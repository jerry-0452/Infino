import { useState, useEffect, useCallback, useRef } from 'react';
import { getSocket } from './socket';
import { chatDb } from './chatDb';
import api from './api';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useToastStore } from '../store/toastStore';
import { v4 as uuidv4 } from 'uuid';

import {
  generateKeyPair,
  encryptDirectMessage,
  decryptMessage,
  encryptGroupMessage,
  decryptGroupMessage,
  decryptGroupKey,
  rotateGroupKey,
  maskKeyForStorage,
  unmaskKeyFromStorage,
  importPrivateKey,
  decryptWithPrivateKey,
  importAESKey,
  decryptAES
} from './crypto';
import { chatAuthSync } from './chatAuthSync';

const MAX_WORDS = 5000;
const TYPING_DEBOUNCE_MS = 300;
const TYPING_STOP_DELAY_MS = 1500;

// Helper to strip HTML for previews and DB storage
const stripHtml = (html: string) => {
  if (!html) return "";
  // Strip HTML tags safely
  return html.replace(/<[^>]*>?/gm, '').trim();
};

const playIncomingTone = () => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.14, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.25);
  } catch (e) {
    console.warn('Notification sound blocked', e);
  }
};

const isLikelyEncryptedPayload = (msg: any) => {
  if (!msg || typeof msg.message !== 'string') return false;
  if (!msg.iv || typeof msg.iv !== 'string') return false;
  // Most ciphertext blobs are base64-like and do not contain spaces.
  return msg.message.length > 16 && !msg.message.includes(' ');
};

export const useChat = (chatId?: string) => {
  const [messagesMap, setMessagesMap] = useState<Record<string, any[]>>({});
  const messages = chatId ? (messagesMap[chatId] || []) : [];
  const { chats, setChats, totalUnreadCount } = useChatStore();

  const chatsRef = useRef<any[]>([]);
  useEffect(() => { chatsRef.current = chats; }, [chats]);

  const messagesMapRef = useRef<Record<string, any[]>>({});
  useEffect(() => { messagesMapRef.current = messagesMap; }, [messagesMap]);
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [e2eReady, setE2eReady] = useState(false);
  const [onlineStatuses, setOnlineStatuses] = useState<Record<string, {isOnline: boolean, lastActive?: Date}>>({});

  const { user, currentOrg, token } = useAuthStore();
  const socket = getSocket();
  const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
  const ownerId = user?._id || '';
  const typingTimeoutRef = useRef<any>(null);
  const typingDebounceRef = useRef<any>(null);
  const isTypingRef = useRef(false);
  const pendingMessagesRef = useRef<any[]>([]);
  const rateLimitUntilRef = useRef<number>(0);
  const lastRateLimitAtRef = useRef<number>(0);
  const privateKeyRef = useRef<string | null>(null);
  const publicKeyRef = useRef<string | null>(null);
  const publicKeyCacheRef = useRef<Map<string, string>>(new Map());
  const groupKeyCacheRef = useRef<Map<string, string>>(new Map());
  const fetchingMsgsRef = useRef<Set<string>>(new Set());
  const syncRepairAttemptedRef = useRef(false);

  // Helper to update messages for a specific chat with state batching optimization
  const updateChatMessages = useCallback((cid: string, updater: (prev: any[]) => any[]) => {
    setMessagesMap(prevMap => {
      const targetCid = cid ? String(cid) : '';
      const currentMsgs = prevMap[targetCid] || [];
      const updatedMsgs = updater(currentMsgs);
      
      return { ...prevMap, [targetCid]: updatedMsgs };
    });
  }, []);

  // ─── Help: Cache Media (Binary blobs to IndexedDB) ────────
  const cacheMedia = useCallback(async (url: string) => {
    if (!url) return;
    try {
      // Check if already cached
      const existing = await chatDb.getMediaBlob(url);
      if (existing) return;

      const fullUrl = url.startsWith('/') ? url : url; 
      const res = await api.get(fullUrl, { responseType: 'blob' }) as any;
      if (res) {
        await chatDb.saveMediaBlob(url, res);
      }
    } catch (err) {
      console.warn('[Cache] Media caching failed', url, err);
    }
  }, []);

  // ─── E2E: Initialize keys on mount ────────────────────────
  useEffect(() => {
    if (!ownerId) return;
    const initKeys = async () => {
      try {
        const validateKeyPair = async (publicKey: string | null, privateKey: string): Promise<boolean> => {
          if (!publicKey) return false;
          try {
            const probe = `probe-${ownerId}-${Date.now()}`;
            const encryptedProbe = await encryptDirectMessage(probe, publicKey, publicKey);
            const decryptedProbe = await decryptMessage(
              encryptedProbe.encryptedMessage,
              encryptedProbe.iv,
              encryptedProbe.encryptedKeyForSender,
              privateKey
            );
            return decryptedProbe === probe;
          } catch {
            return false;
          }
        };

        const storedKey = await chatDb.getPrivateKey(ownerId);
        let privKey: string | null = null;
        let serverPubKey: string | null = null;

        try {
          const serverPubRes: any = await api.get(`/keys/public-key/${ownerId}`);
          serverPubKey = serverPubRes.success && serverPubRes.data?.publicKey ? serverPubRes.data.publicKey : null;
        } catch {
          serverPubKey = null;
        }
        
        if (storedKey) {
          // Try to unmask with current 100k iterations
          privKey = await unmaskKeyFromStorage(storedKey, ownerId);
          
          if (!privKey) {
            // Check if it's a legacy unmasked key (plain text)
            const isLegacyPlain = storedKey.includes('-----') || storedKey.includes('BEGIN') || storedKey.length > 500;
            
            if (isLegacyPlain) {
              console.log('[E2E] Legacy plain key found, migrating to masked storage...');
              privKey = storedKey;
              const masked = await maskKeyForStorage(privKey, ownerId);
              await chatDb.savePrivateKey(ownerId, masked);
            } else {
              // It's likely an old masked key (1k iterations) which we can't unmask.
              // We MUST generate a new key for this device instead of using corrupted data.
              console.warn('[E2E] Incompatible masked key found (new iteration count). Regenerating...');
              privKey = null;
            }
          }
        }

        if (!privKey) {
          if (serverPubKey) {
            setError('Encrypted history exists on another device. Restore your chat key instead of creating a new one.');
            setE2eReady(true);
            return;
          }

          const keyPair = await generateKeyPair();
          privKey = keyPair.privateKey;
          const masked = await maskKeyForStorage(privKey, ownerId);
          await chatDb.savePrivateKey(ownerId, masked);
          await api.put('/keys/public-key', { publicKey: keyPair.publicKey });
          await chatDb.savePublicKey(ownerId, keyPair.publicKey);
          publicKeyRef.current = keyPair.publicKey;
          console.log('[E2E-INIT] NEW keypair generated and saved for', ownerId);
        } else {
          console.log('[E2E-INIT] Existing private key unmasked successfully for', ownerId);

          // Validate which public key actually matches this private key.
          const serverPub = serverPubKey;
          const localPubKey = await chatDb.getPublicKey(ownerId);

          let resolvedPubKey: string | null = null;
          const localValid = await validateKeyPair(localPubKey, privKey);
          const serverValid = await validateKeyPair(serverPub, privKey);

          if (localValid) {
            resolvedPubKey = localPubKey!;
          } else if (serverValid) {
            resolvedPubKey = serverPub!;
          } else {
            // Private key is validly loaded, but no matching public key is available.
            // Regenerate a clean keypair so new incoming messages decrypt correctly.
            const keyPair = await generateKeyPair();
            privKey = keyPair.privateKey;
            const masked = await maskKeyForStorage(privKey, ownerId);
            await chatDb.savePrivateKey(ownerId, masked);
            resolvedPubKey = keyPair.publicKey;
            await chatDb.savePublicKey(ownerId, keyPair.publicKey);
          }

          if (resolvedPubKey) {
            publicKeyRef.current = resolvedPubKey;
            await chatDb.savePublicKey(ownerId, resolvedPubKey);
            if (resolvedPubKey !== serverPub) {
              try {
                await api.put('/keys/public-key', { publicKey: resolvedPubKey });
              } catch (syncErr) {
                console.warn('[E2E] Failed to sync resolved public key to server', syncErr);
              }
            }
          }
        }

        const hasServerSyncData = !!((user as any)?.encryptedPrivateKey && (user as any)?.chatKeySalt);
        if (privKey && !hasServerSyncData && user?.email && !syncRepairAttemptedRef.current) {
          syncRepairAttemptedRef.current = true;
          const shouldMigrate = window.confirm('Secure chat backup is missing for this account. Do you want to verify password and sync this device key now?');
          if (shouldMigrate) {
            const password = window.prompt('Enter your current password to back up encrypted chat key:');
            if (password?.trim()) {
              try {
                await chatAuthSync.pushSyncKeysFromLocalPrivateKey({
                  userId: ownerId,
                  email: user.email,
                  password: password.trim(),
                  privateKey: privKey,
                  publicKey: publicKeyRef.current
                });
              } catch (syncErr) {
                console.warn('[E2E] Auto-migration to sync keys failed', syncErr);
                setError('Could not back up chat key. Please verify your password again from login to restore multi-device chat sync.');
              }
            }
          }
        }
        
        // Double check consistency if both exist (sanity check)
        if (!privKey) {
          console.error('[E2E] Critical: Private key missing after initialization!');
        }

        privateKeyRef.current = privKey;
        setE2eReady(true);
      } catch (err) {
        console.error('[E2E] Key init failed', err);
        setE2eReady(true);
      }
    };
    initKeys();
  }, [ownerId, user]);

  useEffect(() => {
    if (totalUnreadCount > 0) {
      document.title = `(${totalUnreadCount}) Infino Chats`;
    } else {
      document.title = 'Infino | Project Management & Team Chat';
    }
  }, [totalUnreadCount]);

  // Effect: When keys are ready, try to "heal" any encrypted messages in current state
  useEffect(() => {
    if (e2eReady && privateKeyRef.current) {
      const decryptLeftovers = async () => {
        // 1. Heal Chat Previews
        let chatsChanged = false;
        const nextChats = await Promise.all(chats.map(async (c) => {
          if (c.lastMessage && c.lastMessageIv && !c._previewDecrypted) {
            try {
              const res = await decryptMsg({ 
                message: c.lastMessage, 
                iv: c.lastMessageIv, 
                encrypted: true, 
                chatId: c._id, 
                encryptedKeys: c.lastMessageEncryptedKeys || c.encryptedKeys 
              });
              if (res._decrypted) {
                chatsChanged = true;
                return { ...c, lastMessage: res.message, _previewDecrypted: true };
              }
            } catch(e) { /* skip */ }
          }
          return c;
        }));
        
        if (chatsChanged) {
          setChats(nextChats);
          await chatDb.saveChats(nextChats, ownerId);
        }

        // 2. Heal Currently Visible Messages
        const newMsgMap = { ...messagesMapRef.current };
        let totalChanged = false;

        for (const [cid, msgs] of Object.entries(newMsgMap)) {
          let cidChanged = false;
          const healedMsgs = await Promise.all(msgs.map(async (m: any) => {
            if (m.encrypted && !m._decrypted && m.message !== '...') {
              const res = await decryptMsg(m);
              if (res._decrypted) {
                cidChanged = true;
                return res;
              }
            }
            return m;
          }));

          if (cidChanged) {
            newMsgMap[cid] = healedMsgs;
            totalChanged = true;
            // Also update IndexedDB for these healed messages
            await chatDb.saveMessages(healedMsgs, ownerId);
          }
        }

        if (totalChanged) {
          setMessagesMap(newMsgMap);
        }
      };
      decryptLeftovers();
    }
  }, [e2eReady, chats.length, chatId]);

  // ─── E2E: Fetch public key for a user ──────────────────────
  const getPublicKey = useCallback(async (userId: string, forceRefresh = false): Promise<string | null> => {
    const cached = publicKeyCacheRef.current.get(userId);
    if (cached && !forceRefresh) return cached;
    try {
      const res: any = await api.get(`/keys/public-key/${userId}`);
      if (res.success && res.data.publicKey) {
        publicKeyCacheRef.current.set(userId, res.data.publicKey);
        return res.data.publicKey;
      }
    } catch (err) {
      console.error('[E2E] Failed to fetch public key for', userId);
    }
    return null;
  }, []);

  // ─── E2E: Get decrypted group AES key for a chat ──────────
  const getGroupAESKey = useCallback(async (cid: string): Promise<string | null> => {
    const cached = groupKeyCacheRef.current.get(cid);
    if (cached) return cached;
    if (!privateKeyRef.current) return null;
    try {
      let encKey = await chatDb.getGroupKey(cid, ownerId);
      if (!encKey) {
        const res: any = await api.get(`/keys/group-key/${cid}`);
        if (res.success && res.data.encryptedKey) {
          encKey = res.data.encryptedKey;
          await chatDb.saveGroupKey(cid, ownerId, encKey!);
        }
      }
      if (encKey) {
        const decryptedKey = await decryptGroupKey(encKey, privateKeyRef.current);
        groupKeyCacheRef.current.set(cid, decryptedKey);
        return decryptedKey;
      }
    } catch (err) {
      console.error('[E2E] Failed to get group key for chat', cid);
    }
    return null;
  }, [ownerId]);

  // ─── E2E: Decrypt a single message ────────────────────────
  const decryptMsg = useCallback(async (msg: any): Promise<any> => {
    if (!msg.encrypted || msg._decrypted) return msg;
    if (!isLikelyEncryptedPayload(msg)) return { ...msg, _decrypted: false };
    
    // Resilient E2E Initialization: Wait up to 15 seconds for keys to load
    // Slow unmasking (PBKDF2) or heavy main-thread load can cause delays.
    let waitAttempts = 0;
    while (!privateKeyRef.current && waitAttempts < 150) {
      await new Promise(r => setTimeout(r, 100));
      waitAttempts++;
    }

    // If keys aren't ready yet, don't try to decrypt but don't mark as failed either
    if (!privateKeyRef.current) return msg;

    try {
      let plaintext = msg.message;
      let decrypted = false;

      // 1. Decrypt main message
      if (msg.encryptedKeys) {
        // Robust key lookup
        let keys = msg.encryptedKeys;
        if (typeof keys === 'string') {
          try {
            keys = JSON.parse(keys);
          } catch (e) {
            console.error('[E2E-DEBUG] Failed to parse encryptedKeys string', e);
          }
        }
        
        const currentId = user?._id;
        if (!currentId) return msg;

        const myEncKey = keys[currentId] || 
                         keys[String(currentId)] || 
                         (keys.get && typeof keys.get === 'function' ? (keys.get(currentId) || keys.get(String(currentId))) : null);
                         
        if (myEncKey) {
          try {
            plaintext = await decryptMessage(msg.message, msg.iv, myEncKey, privateKeyRef.current);
            decrypted = true;
          } catch (e) {
            // Ignore malformed payloads quietly to avoid noisy console spam.
            if ((e as any)?.name !== 'DataError') {
              console.error('[E2E-DEBUG] decryptMessage failed for', msg._id || msg.tempId, e);
            }
            // If it's a DataError, it might be due to incorrect key import or malformed ciphertext
            // We'll keep the ciphertext to allow for future retries if it's a transient issue
          }
        }
      } else if (msg.encrypted && msg.iv) {
        // Might be a group message
        const chat = chatsRef.current.find(c => String(c._id) === String(msg.chatId));
        if (chat?.type === 'GROUP') {
          const groupKey = await getGroupAESKey(msg.chatId);
          if (groupKey) {
            try {
              plaintext = await decryptGroupMessage(msg.message, msg.iv, groupKey);
              decrypted = true;
            } catch (e) {
              console.error('[E2E-DEBUG] decryptGroupMessage failed', e);
            }
          }
        }
      }

      // If we successfully decrypted, update the message
      if (decrypted) {
        const updatedMsg = { ...msg, message: plaintext, _decrypted: true };
        
        // Also handle replies
        if (updatedMsg.replyToContext?.message && updatedMsg.replyToContext?.iv) {
          try {
            if (updatedMsg.replyToContext.encryptedKey) {
               const aesKeyBase64 = await decryptWithPrivateKey(updatedMsg.replyToContext.encryptedKey, await importPrivateKey(privateKeyRef.current!));
               const aesKey = await importAESKey(aesKeyBase64);
               updatedMsg.replyToContext.message = await decryptAES(updatedMsg.replyToContext.message, updatedMsg.replyToContext.iv, aesKey);
            } else {
              const groupKey = await getGroupAESKey(msg.chatId);
              if (groupKey) {
                updatedMsg.replyToContext.message = await decryptGroupMessage(updatedMsg.replyToContext.message, updatedMsg.replyToContext.iv, groupKey);
              }
            }
          } catch(e) {}
        }
        return updatedMsg;
      }

      // If decryption failed or wasn't possible yet, return original message
      // UI will show '...' if msg.encrypted and !msg._decrypted
      return { ...msg, _decrypted: false };
    } catch (err) {
      console.error('[E2E] Decrypt outer catch for message', msg._id || msg.tempId, err);
      return { ...msg, _decrypted: false };
    }
  }, [ownerId, getGroupAESKey]);

  // ─── Fetch Chats (LOCAL-FIRST — WhatsApp-style) ────────────
  // Local IndexedDB = source of truth for previously decrypted data.
  // Server = only consulted for NEW chats not in local.
  const fetchChats = useCallback(async () => {
    if (!ownerId) return;
    try {
      // 1. Load from Local DB immediately (this is instant, already decrypted)
      const localChats = await chatDb.getChats(ownerId);
      const deletedIds = await chatDb.getDeletedChatIds(ownerId);
      
      const deduplicate = (list: any[]) => {
        const seen = new Map();
        list.forEach(c => {
          if (!c || deletedIds.includes(String(c._id))) return;
          
          let key = String(c._id);
          if (c.type === 'DIRECT') {
            const memberIds = (c.members || [])
              .map((m: any) => String(m._id || m))
              .sort();
            key = `dm:${memberIds.join(':')}`;
          }
          
          const existing = seen.get(key);
          const currentTs = new Date(c.lastMessageAt || c.updatedAt || 0).getTime();
          const existingTs = existing ? new Date(existing.lastMessageAt || existing.updatedAt || 0).getTime() : -1;
          if (currentTs > existingTs) {
            seen.set(key, c);
          }
        });

        return Array.from(seen.values())
          .filter(c => {
            if (c.type === 'DIRECT' && !c.lastMessage && String(c._id) !== String(chatId)) {
              return false;
            }
            return true;
          })
          .sort((a: any, b: any) => {
            const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
            const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
            return tB - tA;
          });
      };

      // Build local map for fast lookup
      const localMap = new Map<string, any>();
      const filteredLocal = deduplicate(localChats);
      filteredLocal.forEach(c => localMap.set(c._id, c));

      // Show local data INSTANTLY — no decryption needed (already stored decrypted)
      setChats(filteredLocal);

      // 2. Background server sync — only for NEW chats not in local
      if (!orgId) return;

      const res: any = await api.get(`/chats?organizationId=${orgId}`);
      if (res.success) {
        const serverChats = deduplicate(res.data || []);
        
        // Separate: new chats (not in local) vs existing chats
        const newChats: any[] = [];
        const updatedMetadata: any[] = [];

        for (const sc of serverChats) {
          const local = localMap.get(sc._id);
          if (!local) {
            // Completely new chat — need to decrypt preview
            newChats.push(sc);
          } else {
            // Existing chat — only update metadata (members, admin, etc.)
            // NEVER overwrite local lastMessage if it's already decrypted
            const serverTime = new Date(sc.lastMessageAt || sc.updatedAt || 0).getTime();
            const localTime = new Date(local.lastMessageAt || local.updatedAt || 0).getTime();
            if (serverTime > localTime) {
              // Server has a NEWER message than local — this means a message arrived
              // while we were offline. Decrypt that new preview.
              updatedMetadata.push(sc);
            }
          }
        }

        const processNewOrUpdated = async (chatList: any[]) => {
          return Promise.all(chatList.map(async (c: any) => {
            const isEncrypted = !!(c.lastMessageIv || (c.lastMessage && c.lastMessage.length > 20 && !c.lastMessage.includes(' ') && /^[A-Za-z0-9+/=]+$/.test(c.lastMessage.substring(0, 40))));
            
            // IF keys are ready, try to decrypt. IF NOT, keep it encrypted so leftovers effect can pick it up.
            if (isEncrypted && !c._previewDecrypted && privateKeyRef.current) {
              try {
                const decryptedMsg = await decryptMsg({ 
                  message: c.lastMessage, 
                  iv: c.lastMessageIv, 
                  encrypted: true, 
                  chatId: c._id, 
                  encryptedKeys: c.lastMessageEncryptedKeys || c.encryptedKeys 
                });
                if (decryptedMsg && (decryptedMsg._decrypted || decryptedMsg.isDecrypted)) {
                  // SUCCESS: return decrypted preview
                  return { ...c, lastMessage: decryptedMsg.message, _previewDecrypted: true };
                }
              } catch(e) {
                console.warn('[E2E] Background decryption failed for chat', c._id);
              }
            }
            // NO SUCCESS OR KEYS NOT READY: return as-is (Leftovers effect will retry later)
            return { ...c, _previewDecrypted: c._previewDecrypted || !isEncrypted };
          }));
        };

        const processedNew = await processNewOrUpdated(newChats);
        const processedUpdated = await processNewOrUpdated(updatedMetadata);

        if (processedNew.length > 0 || processedUpdated.length > 0) {
          setChats(prev => {
            const merged = new Map<string, any>();
            // Start with LOCAL state (already decrypted, already correct)
            prev.forEach(c => merged.set(String(c._id), c));

            // Add truly new chats
            processedNew.forEach(nc => merged.set(String(nc._id), nc));

            // For updated chats: merge metadata but preserve local lastMessage if local was decrypted
            processedUpdated.forEach(uc => {
              const sid = String(uc._id);
              const existing = merged.get(sid);
              if (existing) {
                merged.set(sid, {
                  ...existing,
                  // Sync metadata from server
                  members: uc.members || existing.members,
                  admin: uc.admin || existing.admin,
                  name: uc.name || existing.name,
                  avatar: uc.avatar || existing.avatar,
                  lastMessage: uc._previewDecrypted ? uc.lastMessage : existing.lastMessage,
                  lastMessageAt: uc.lastMessageAt,
                  lastMessageSenderId: uc.lastMessageSenderId,
                  lastMessageReadBy: uc.lastMessageReadBy,
                  unreadCount: uc.unreadCount ?? 0,
                  _previewDecrypted: uc._previewDecrypted || existing._previewDecrypted,
                  updatedAt: uc.updatedAt,
                });
              } else {
                merged.set(sid, uc);
              }
            });

            // Sync metadata for existence both locally and server-wide
            serverChats.forEach(sc => {
              const sid = String(sc._id);
              const existing = merged.get(sid);
              if (existing && !processedUpdated.some(u => String(u._id) === sid) && !processedNew.some(n => String(n._id) === sid)) {
                merged.set(sid, {
                  ...existing,
                  members: sc.members || existing.members,
                  admin: sc.admin || existing.admin,
                  name: sc.name || existing.name,
                  avatar: sc.avatar || existing.avatar,
                  unreadCount: sc.unreadCount ?? 0,
                });
              }
            });

            const sorted = Array.from(merged.values()).sort((a: any, b: any) => {
              const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
              const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
              return tB - tA;
            });

            // Persist merged state back to IndexedDB
            chatDb.saveChats(sorted, ownerId);
            return sorted;
          });
        }
        
        // ─── SELF-HEALING: Remove stale local chats ──────────
        // If a chat exists locally but was deleted from the server (MongoDB), remove it.
        const serverIds = new Set(serverChats.map(sc => String(sc._id)));
        const staleChats = Array.from(localMap.values()).filter(lc => !serverIds.has(String(lc._id)));
        
        if (staleChats.length > 0) {
          console.log(`[Self-Healing] Removing ${staleChats.length} stale chats from local storage`);
          for (const sc of staleChats) {
            await chatDb.removeChat(sc._id, ownerId);
            await chatDb.deleteMessagesForChat(sc._id, ownerId);
          }
          setChats(prev => prev.filter(c => serverIds.has(String(c._id))));
        }
      }
    } catch (err) {
      console.error('Fetch chats failed', err);
    }
  }, [orgId, ownerId]);

  // ─── Fetch Messages (LOCAL-FIRST — WhatsApp-style) ────────
  // Local IndexedDB already has decrypted messages. Load them instantly.
  // Server is only for NEW messages that arrived while offline.
  const fetchMessages = useCallback(async (cid: string) => {
    if (!ownerId || !cid) return;
    
    // Deduplicate: Don't start multiple parallel fetches for the same chat
    if (fetchingMsgsRef.current.has(String(cid))) return;
    fetchingMsgsRef.current.add(String(cid));

    // Check if we already have these messages and stay silent to avoid flicker
    const existing = messagesMap[cid] || [];
    if (existing.length === 0) setLoading(true);
    
    // 1. Load local messages instantly (already decrypted from IndexedDB)
    const localMsgs = await chatDb.getMessages(cid, ownerId);
    const localMap = new Map<string, any>();
    localMsgs.forEach(m => localMap.set(m._id || m.tempId, m));
    
    // Set local into state immediately — decrypt what we can from local storage
    const localDecrypted = await Promise.all(localMsgs.map(m => decryptMsg(m)));
    updateChatMessages(cid, prev => {
      const mergedMap = new Map();
      prev.forEach(m => mergedMap.set(m._id || m.tempId, m));
      localDecrypted.forEach(m => {
        const key = m._id || m.tempId;
        if (!mergedMap.has(key) || (m._decrypted && !mergedMap.get(key)._decrypted)) {
          mergedMap.set(key, m);
        }
      });
      return Array.from(mergedMap.values())
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    });

    try {
      if (!orgId) return;

      // 2. Background server sync — only decrypt NEW messages not in local
      const res: any = await api.get(`/chats/${cid}/messages?limit=100`);
      if (res.success) {
        const serverMsgs = res.data;
        
        // Split: find messages NOT in local (new ones) vs already in local
        const newServerMsgs: any[] = [];
        serverMsgs.forEach((sm: any) => {
          const key = sm._id || sm.tempId;
          const localVersion = localMap.get(key);
          if (!localVersion || (localVersion.encrypted && !localVersion._decrypted)) {
            // Brand new message from server or local version failed to decrypt — needs decryption
            newServerMsgs.push(sm);
          }
          // If local version exists and is already decrypted → keep local, skip server version
        });

        // Only decrypt the truly new messages (not everything)
        let newDecrypted: any[] = [];
        if (newServerMsgs.length > 0) {
          // Ensure keys are ready before decrypting (wait up to 3 seconds)
          let waitAttempts = 0;
          while (!privateKeyRef.current && waitAttempts < 30) {
            await new Promise(resolve => setTimeout(resolve, 100));
            waitAttempts++;
          }
          console.log('[E2E-DEBUG] decrypting newServerMsgs:', newServerMsgs.length, 'keys ready?', !!privateKeyRef.current);
          newDecrypted = await Promise.all(newServerMsgs.map((m: any) => decryptMsg(m)));
          console.log('[E2E-DEBUG] newDecrypted result counts:', newDecrypted.filter(m => m._decrypted).length, 'success');
        }

        // 3. SECURE MERGE: Prevent server-side ciphertext from overwriting local plaintext
        updateChatMessages(cid, prev => {
          const mergedMap = new Map();
          
          // Map local messages by ID and tempId for robust lookup
          prev.forEach(m => {
            if (m._id) mergedMap.set(String(m._id), m);
            if (m.tempId) mergedMap.set(String(m.tempId), m);
          });
          
          newDecrypted.forEach(sm => {
            const sid = sm._id ? String(sm._id) : null;
            const tid = sm.tempId ? String(sm.tempId) : null;
            
            const existing = (sid && mergedMap.get(sid)) || (tid && mergedMap.get(tid));

            if (existing) {
              // Only overwrite if server message is decrypted OR local is missing decryption
              // If local message is already decrypted, WE KEEP IT (it's the source of truth)
              // Merging server data into existing local message
              // Strategy: Keep local decryption (plaintext) if better than server (ciphertext)
              const updated = { 
                ...existing, 
                ...sm, 
                message: (existing._decrypted && !sm._decrypted) ? existing.message : sm.message,
                _decrypted: existing._decrypted || sm._decrypted
              };
              if (sid) mergedMap.set(sid, updated);
              if (tid) mergedMap.set(tid, updated);
            } else {
              // Truly new message from server
              if (sid) mergedMap.set(sid, sm);
              else if (tid) mergedMap.set(tid, sm);
            }
          });

          // Convert back to unique array and sort
          const finalMsgs = Array.from(new Set(mergedMap.values()))
            .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          
          // Background persist the merged state
          chatDb.saveMessages(finalMsgs, ownerId);
          
          return finalMsgs;
        });

        // Persist new messages to IndexedDB (already decrypted)
        if (newDecrypted.length > 0) {
          await chatDb.saveMessages(newDecrypted, ownerId);
        }
      }
    } catch (err: any) {
      console.error('Fetch messages failed', err);
      // ─── SELF-HEALING: Chat not found ─────────────────────
      if (err.response?.status === 404 || err.message?.includes('404') || err.data?.message === 'Chat not found') {
        console.warn(`[Self-Healing] Syncing deletion: Chat ${cid} not found on server. Clearing local.`);
        setChats(prev => prev.filter(c => String(c._id) !== String(cid)));
        updateChatMessages(cid, () => []);
        await chatDb.removeChat(cid, ownerId);
        await chatDb.deleteMessagesForChat(cid, ownerId);
      }
    } finally {
      fetchingMsgsRef.current.delete(String(cid));
      if (localMsgs.length === 0) setLoading(false);
    }
  }, [ownerId, orgId, updateChatMessages]);

  // ─── Send Message (with E2E encryption) ───────────────────
  const sendMessage = useCallback(async (cid: string, text: string, type = 'TEXT', extras: any = {}) => {
    const mediaCaption = type === 'TEXT' ? '' : stripHtml(text || '').trim();
    const processedMessage = type === 'TEXT' ? stripHtml(text) : (mediaCaption || `Sent ${type.toLowerCase()}`);

    if (type === 'TEXT') {
      if (!processedMessage.trim()) return;
      const wordCount = processedMessage.split(/\s+/).filter(Boolean).length;
      if (wordCount > MAX_WORDS) {
        setError(`Message exceeds ${MAX_WORDS} word limit`);
        return;
      }
    }

    setError(null);
    const tempId = uuidv4();

    // Find current chat for encryption context
    const currentChat = chats.find(c => c._id === cid);
    let encryptedPayload: any = {};

    const messageToEncrypt = type === 'TEXT' ? text : processedMessage;

    if (type === 'TEXT' && messageToEncrypt && privateKeyRef.current && publicKeyRef.current && currentChat) {
      try {
        if (currentChat.type === 'DIRECT') {
          const otherMember = currentChat.members?.find((m: any) => String(m._id || m) !== ownerId);
          const otherUserId = otherMember?._id || otherMember;
          if (otherUserId) {
            // Force fresh key fetch to avoid stale key-cache encryption mismatches.
            const otherPubKey = await getPublicKey(otherUserId, true);
            if (otherPubKey && publicKeyRef.current) {
              const result = await encryptDirectMessage(messageToEncrypt, otherPubKey, publicKeyRef.current);
              encryptedPayload = {
                encrypted: true,
                message: result.encryptedMessage,
                iv: result.iv,
                encryptedKeys: {
                  [otherUserId]: result.encryptedKeyForReceiver,
                  [ownerId]: result.encryptedKeyForSender
                }
              };
            }
          }
        } else if (currentChat.type === 'GROUP') {
          const groupKey = await getGroupAESKey(cid);
          if (groupKey) {
            const result = await encryptGroupMessage(messageToEncrypt, groupKey);
            encryptedPayload = {
              encrypted: true,
              message: result.encryptedMessage,
              iv: result.iv
            };
          }
        }
      } catch (err) {
        console.error('[E2E] Encryption failed, sending unencrypted', err);
      }
    }

    const payload: any = {
      chatId: cid,
      senderId: user?._id,
      senderName: `${user?.firstName} ${user?.lastName}`,
      message: encryptedPayload.encrypted ? encryptedPayload.message : messageToEncrypt,
      type,
      tempId,
      mediaUrl: extras.mediaUrl,
      fileName: extras.fileName,
      fileSize: extras.fileSize,
      tags: extras.tags || [],
      links: extras.links || [],
      replyTo: extras.replyTo,
      replyToContext: extras.replyToContext || undefined,
      isEdited: false,
      isDeleted: false,
      encrypted: !!encryptedPayload.encrypted,
      iv: encryptedPayload.iv,
      encryptedKeys: encryptedPayload.encryptedKeys,
      createdAt: new Date().toISOString()
    };

    // Optimistic update (show status locally)
    const localMsg = { 
      ...payload, 
      message: messageToEncrypt, 
      _decrypted: true, 
      status: 'pending' // WhatsApp-style: pending -> sent -> delivered -> read
    };
    updateChatMessages(cid, prev => [localMsg, ...prev]);
    await chatDb.saveMessage(localMsg, ownerId);
    if (localMsg.mediaUrl) cacheMedia(localMsg.mediaUrl);

    // Update chat list optimistically to move this chat to the top
    setChats(prev => {
      const exists = prev.some(c => String(c._id) === String(cid));
      
      let updated;
      if (exists) {
        updated = prev.map(c => 
          String(c._id) === String(cid) 
            ? { 
                ...c, 
                lastMessage: processedMessage, 
                lastMessageAt: payload.createdAt, 
                updatedAt: payload.createdAt, 
                lastMessageSenderId: ownerId,
                unreadCount: 0,
                _previewDecrypted: true 
              } 
            : c
        );
      } else {
        // NEW CHAT CASE: If it's not in the sidebar, we find it from stable chats or create a placeholder
        const chatInfo = currentChat || chats.find(c => String(c._id) === String(cid));
        if (chatInfo) {
          updated = [{
            ...chatInfo,
            lastMessage: processedMessage,
            lastMessageAt: payload.createdAt,
            updatedAt: payload.createdAt,
            lastMessageSenderId: ownerId,
            _previewDecrypted: true
          }, ...prev];
        } else {
          updated = prev; // Fallback
        }
      }

      updated.sort((a: any, b: any) => {
        const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
        const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
        return tB - tA;
      });

      // Persist to IndexedDB immediately
      chatDb.saveChats(updated, ownerId);
      return updated;
    });

    // FIX #8: Socket emit with ACK + retry on failure
    const emitWithRetry = (msgPayload: any) => {
      if (!socket.connected) {
        if (!pendingMessagesRef.current.some(p => p.tempId === msgPayload.tempId)) {
          pendingMessagesRef.current.push(msgPayload);
        }
        return;
      }

      socket.emit('chat:send', msgPayload, async (ack: any) => {
        if (ack?.success) {
          // Update status in state
          updateChatMessages(cid, prev => prev.map(m => 
            (m.tempId === msgPayload.tempId) ? { ...m, _id: ack._id, status: 'sent' } : m
          ));
          // Update status in DB
          await chatDb.updateMessage(msgPayload.tempId, { _id: ack._id, status: 'sent' });
          pendingMessagesRef.current = pendingMessagesRef.current.filter(p => p.tempId !== msgPayload.tempId);
        } else if (ack?.error) {
          if (ack.error !== 'rate_limited') {
            setError(ack.error);
          } else {
            rateLimitUntilRef.current = Date.now() + 15000;
          }
          updateChatMessages(cid, prev => prev.map(m => 
            (m.tempId === msgPayload.tempId) ? { ...m, status: 'error' } : m
          ));
        }
      });
    };
    socket.emit('chat:read', { chatId: cid, userId: ownerId }); // Implicitly read when replying
    emitWithRetry(payload);
  }, [user, socket, ownerId, chats, getPublicKey, getGroupAESKey, updateChatMessages]);

  // ─── Edit Message (re-encrypts if encrypted) ──────────────
  const editMessage = useCallback(async (messageId: string, newText: string) => {
    try {
      const wordCount = newText.split(/\s+/).filter(Boolean).length;
      if (wordCount > MAX_WORDS) {
        setError(`Message exceeds ${MAX_WORDS} word limit`);
        return;
      }

      // Find the original message to check if it was encrypted
      const origMsg = messages.find(m => m._id === messageId);
      let editPayload: any = { text: newText };
      let socketPayload: any = { chatId, messageId, text: newText, senderId: user?._id };

      if (origMsg?.encrypted && privateKeyRef.current && publicKeyRef.current) {
        try {
          const currentChat = chats.find(c => c._id === chatId);
          if (currentChat?.type === 'DIRECT') {
            const otherMember = currentChat.members?.find((m: any) => String(m._id || m) !== ownerId);
            const otherUserId = otherMember?._id || otherMember;
            if (otherUserId) {
              const otherPubKey = await getPublicKey(otherUserId, true);
              if (otherPubKey) {
                const result = await encryptDirectMessage(newText, otherPubKey, publicKeyRef.current!);
                editPayload = { text: result.encryptedMessage, encrypted: true, iv: result.iv, encryptedKeys: { [otherUserId]: result.encryptedKeyForReceiver, [ownerId]: result.encryptedKeyForSender } };
                socketPayload = { ...socketPayload, text: result.encryptedMessage, encrypted: true, iv: result.iv, encryptedKeys: editPayload.encryptedKeys };
              }
            }
          } else if (currentChat?.type === 'GROUP') {
            const groupKey = await getGroupAESKey(chatId!);
            if (groupKey) {
              const result = await encryptGroupMessage(newText, groupKey);
              editPayload = { text: result.encryptedMessage, encrypted: true, iv: result.iv };
              socketPayload = { ...socketPayload, text: result.encryptedMessage, encrypted: true, iv: result.iv };
            }
          }
        } catch (err) {
          console.error('[E2E] Re-encryption on edit failed', err);
        }
      }

      const res: any = await api.patch(`/chats/messages/${messageId}`, editPayload);
      if (res.success) {
        updateChatMessages(chatId!, prev => prev.map(m =>
          String(m._id) === String(messageId) ? { ...m, message: newText, isEdited: true, _decrypted: true } : m
        ));
        await chatDb.updateMessage(messageId, { message: newText, isEdited: true, _decrypted: true });

        if (chatId) {
          socket.emit('chat:edit', socketPayload);
          
          // Update sidebar preview immediately
          const previewText = stripHtml(newText).substring(0, 100) || (origMsg?.type === 'TEXT' ? 'Message' : `Sent ${origMsg?.type.toLowerCase()}`);
          setChats(prev => {
            const updated = prev.map(c => 
              String(c._id) === String(chatId) 
                ? { ...c, lastMessage: previewText, lastMessageAt: new Date().toISOString(), _previewDecrypted: true, lastMessageIv: undefined } 
                : c
            );
            chatDb.saveChats(updated, ownerId);
            return updated;
          });
        }
      }
    } catch (err) {
      console.error('Edit message failed', err);
    }
  }, [chatId, socket, user, messages, chats, ownerId, getPublicKey, getGroupAESKey, updateChatMessages]);

  const deleteMessage = useCallback(async (messageId: string) => {
    if (!chatId) return;

    // OPTIMISTIC UPDATE: keep bubble but mark as deleted
    updateChatMessages(chatId, prev => prev.map(m =>
      String(m._id) === String(messageId)
        ? { ...m, isDeleted: true, message: '', mediaUrl: undefined, fileName: undefined, fileSize: undefined }
        : m
    ));
    setChats(prev => {
      const updated = prev.map(c => 
        String(c._id) === String(chatId) 
          ? { ...c, lastMessage: 'Message deleted by its author', lastMessageAt: new Date().toISOString(), _previewDecrypted: true, lastMessageIv: undefined } 
          : c
      );
      chatDb.saveChats(updated, ownerId);
      return updated;
    });

    try {
      // Backend calls in background
      const res: any = await api.delete(`/chats/messages/${messageId}`);
      if (res.success) {
        await chatDb.updateMessage(messageId, { isDeleted: true, message: '', mediaUrl: undefined, fileName: undefined, fileSize: undefined });
        socket.emit('chat:delete', { chatId, messageId, senderId: user?._id });
      }
    } catch (err) {
      console.error('Delete message failed', err);
    }
  }, [chatId, socket, user, updateChatMessages, ownerId, setChats]);

  const deleteConversation = useCallback(async (cid: string) => {
    // OPTIMISTIC UPDATE: Instant disappearance
    setChats(prev => prev.filter(c => String(c._id) !== String(cid)));
    updateChatMessages(cid, () => []);

    try {
      const res: any = await api.delete(`/chats/${cid}/conversation`);
      if (res.success || res.status === 200) {
        await chatDb.markChatDeleted(cid, ownerId);
        await chatDb.deleteMessagesForChat(cid, ownerId);
        await chatDb.removeChat(cid, ownerId);
        
        // Background re-fetch (don't let it overwrite local filter immediately)
        setTimeout(() => fetchChats(), 2000);
      }
    } catch (err: any) {
      console.error('Delete conversation failed', err);
      // Even if API fails (e.g. 404 already deleted), clean up locally
      if (err.response?.status === 404 || err.data?.message === 'Chat not found') {
        await chatDb.markChatDeleted(cid, ownerId);
        await chatDb.deleteMessagesForChat(cid, ownerId);
        await chatDb.removeChat(cid, ownerId);
      }
    }
  }, [ownerId, updateChatMessages, setChats, fetchChats]);

  // ─── Create Direct Chat ───────────────────────────────────
  const createDirectChat = useCallback(async (targetUserId: string) => {
    try {
      // Check if already exists locally
      const existing = chats.find(c =>
        c.type === 'DIRECT' && c.members?.some((m: any) => String(m._id || m) === String(targetUserId))
      );
      if (existing) return existing;

      const res: any = await api.post('/chats/direct', { targetUserId }, { params: { organizationId: orgId } });
      if (res.success) {
        const newChat = res.data;
        await chatDb.unmarkChatDeleted(newChat._id, ownerId);
        
        // Fix double-click bug: Manually inject the new chat into the store immediately
        setChats(prev => {
          const exists = prev.some(c => c._id === newChat._id);
          if (exists) return prev;
          return [newChat, ...prev];
        });

        // Trigger background sync but don't wait for it
        fetchChats(); 
        return newChat;
      }
    } catch (err) {
      console.error('Create direct chat failed', err);
    }
    return null;
  }, [chats, orgId, ownerId, fetchChats, setChats]);


  // ─── Create Group Chat (+ generate group E2E key) ──────────
  const createGroupChat = useCallback(async (name: string, memberIds: string[], projectId?: string) => {
    try {
      const res: any = await api.post('/chats/group', { name, members: memberIds, projectId }, { params: { organizationId: orgId } });
      if (res.success) {
        const newChat = res.data;
        // E2E: Generate group AES key and encrypt for each member
        try {
          const allMemberIds = [...memberIds, ownerId];
          const keysRes: any = await api.post('/keys/public-keys', { userIds: allMemberIds });
          if (keysRes.success) {
            const memberKeys = keysRes.data.filter((k: any) => k.publicKey);
            if (memberKeys.length > 0) {
              const rotation = await rotateGroupKey(memberKeys.map((k: any) => ({ userId: k.userId, publicKey: k.publicKey })));
              const encryptedKeys: Record<string, string> = {};
              rotation.encryptedKeysForMembers.forEach(ek => { encryptedKeys[ek.userId] = ek.encryptedKey; });
              await api.put(`/keys/group-keys/${newChat._id}`, { encryptedKeys });
              groupKeyCacheRef.current.set(newChat._id, rotation.newGroupKeyBase64);
              if (encryptedKeys[ownerId]) {
                await chatDb.saveGroupKey(newChat._id, ownerId, encryptedKeys[ownerId]);
              }
            }
          }
        } catch (err) {
          console.error('[E2E] Group key generation failed', err);
        }
        await fetchChats();
        return newChat;
      }
    } catch (err) {
      console.error('Create group chat failed', err);
    }
    return null;
  }, [orgId, fetchChats, ownerId]);

  // ─── Group: Exit ──────────────────────────────────────────
  const exitGroup = useCallback(async (cid: string) => {
    try {
      const res: any = await api.post(`/chats/${cid}/exit`);
      if (res.success) {
        // FIX #11: Notify server to remove user from socket room
        socket.emit('chat:exit_group', { chatId: cid, userId: user?._id });
        socket.emit('chat:leave', cid);
        setChats(prev => prev.filter(c => c._id !== cid));
        await chatDb.removeChat(cid, ownerId);
        // E2E: Clean local group key
        groupKeyCacheRef.current.delete(cid);
        await chatDb.deleteGroupKey(cid, ownerId);
        updateChatMessages(cid, () => []);
      }
    } catch (err) {
      console.error('Exit group failed', err);
    }
  }, [ownerId, socket, user, updateChatMessages]);

  // ─── Group: Add Members (+ re-encrypt group key for new members) ──
  const addGroupMembers = useCallback(async (cid: string, memberIds: string[]) => {
    try {
      const res: any = await api.post(`/chats/${cid}/members`, { memberIds }, { params: { organizationId: orgId } });
      if (res.success) {
        socket.emit('chat:member_update', { chatId: cid });
        // E2E: Re-encrypt existing group key for all members (including new)
        try {
          const chat = res.data;
          if (chat?.type === 'GROUP' && String(chat.admin) === ownerId) {
            const allMemberIds = chat.members.map((m: any) => m._id || m);
            const keysRes: any = await api.post('/keys/public-keys', { userIds: allMemberIds });
            if (keysRes.success) {
              const memberKeys = keysRes.data.filter((k: any) => k.publicKey);
              const rotation = await rotateGroupKey(memberKeys.map((k: any) => ({ userId: k.userId, publicKey: k.publicKey })));
              const encryptedKeys: Record<string, string> = {};
              rotation.encryptedKeysForMembers.forEach(ek => { encryptedKeys[ek.userId] = ek.encryptedKey; });
              await api.put(`/keys/group-keys/${cid}`, { encryptedKeys });
              groupKeyCacheRef.current.set(cid, rotation.newGroupKeyBase64);
              if (encryptedKeys[ownerId]) {
                await chatDb.saveGroupKey(cid, ownerId, encryptedKeys[ownerId]);
              }
            }
          }
        } catch (err) {
          console.error('[E2E] Group key update failed after adding members', err);
        }
        await fetchChats();
        return res.data;
      }
    } catch (err) {
      console.error('Add members failed', err);
    }
    return null;
  }, [orgId, socket, fetchChats, ownerId]);

  // ─── Group: Remove Member (+ key rotation) ─────────────────
  const removeGroupMember = useCallback(async (cid: string, targetId: string) => {
    try {
      const res: any = await api.delete(`/chats/${cid}/members/${targetId}`);
      if (res.success) {
        socket.emit('chat:member_update', { chatId: cid });
        // E2E: Rotate group key since a member was removed
        try {
          const chat = res.data;
          if (chat?.type === 'GROUP' && chat.members && String(chat.admin) === ownerId) {
            const memberIds = chat.members.map((m: any) => m._id || m).filter((id: string) => id !== targetId);
            const keysRes: any = await api.post('/keys/public-keys', { userIds: memberIds });
            if (keysRes.success) {
              const memberKeys = keysRes.data.filter((k: any) => k.publicKey);
              const rotation = await rotateGroupKey(memberKeys.map((k: any) => ({ userId: k.userId, publicKey: k.publicKey })));
              const encryptedKeys: Record<string, string> = {};
              rotation.encryptedKeysForMembers.forEach(ek => { encryptedKeys[ek.userId] = ek.encryptedKey; });
              await api.put(`/keys/group-keys/${cid}`, { encryptedKeys });
              groupKeyCacheRef.current.set(cid, rotation.newGroupKeyBase64);
              await chatDb.saveGroupKey(cid, ownerId, encryptedKeys[ownerId] || '');
            }
          }
        } catch (err) {
          console.error('[E2E] Group key rotation failed after member removal', err);
        }
        await fetchChats();
        return res.data;
      }
    } catch (err) {
      console.error('Remove member failed', err);
    }
    return null;
  }, [socket, fetchChats, ownerId]);

  // ─── Group: Transfer Admin ────────────────────────────────
  const transferAdmin = useCallback(async (cid: string, newAdminId: string) => {
    try {
      const res: any = await api.patch(`/chats/${cid}/admin`, { newAdminId });
      if (res.success) {
        await fetchChats();
        return res.data;
      }
    } catch (err) {
      console.error('Transfer admin failed', err);
    }
    return null;
  }, [fetchChats]);

  // ─── Group: Delete ────────────────────────────────────────
  const deleteGroup = useCallback(async (cid: string) => {
    // OPTIMISTIC UPDATE
    setChats(prev => prev.filter(c => String(c._id) !== String(cid)));
    updateChatMessages(cid, () => []);

    try {
      const res: any = await api.delete(`/chats/${cid}/group`);
      if (res.success) {
        await chatDb.removeChat(cid, ownerId);
        await chatDb.deleteMessagesForChat(cid, ownerId);
      }
    } catch (err) {
      console.error('Delete group failed', err);
    }
  }, [ownerId, updateChatMessages, setChats]);

  // ─── Upload File ──────────────────────────────────────────
  const uploadFile = useCallback(async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5MB limit');
      return null;
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      const tryUpload = async () => api.post('/chats/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      let res: any;
      try {
        res = await tryUpload();
      } catch {
        // One silent retry for transient network/proxy hiccups.
        res = await tryUpload();
      }
      if (res.success) return res.data;
    } catch (err) {
      console.error('Upload failed', err);
      setError('File upload failed');
    }
    return null;
  }, []);

  // ─── FIX #7: Typing with debounce ─────────────────────────
  const sendTypingStatus = useCallback((typing: boolean) => {
    if (!chatId || !user) return;
    socket.emit(typing ? 'typing' : 'stop_typing', {
      chatId,
      userName: user.firstName
    });
    isTypingRef.current = typing;
  }, [chatId, user, socket]);

  const handleKeyPress = useCallback(() => {
    // Debounce: only emit typing_start if not already typing
    if (!isTypingRef.current) {
      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
      typingDebounceRef.current = setTimeout(() => {
        sendTypingStatus(true);
      }, TYPING_DEBOUNCE_MS);
    }
    // Reset stop timer on every keystroke
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sendTypingStatus(false);
    }, TYPING_STOP_DELAY_MS);
  }, [sendTypingStatus]);

  // ─── Initial fetch ────────────────────────────────────────
  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  // ─── Automatic Retry Mechanism ──────────────────────────
  // ─── Automatic Retry Mechanism (Sequential Delivery) ──────
  const retryPendingMessages = useCallback(async () => {
    if (!socket.connected || !ownerId) return;
    if (Date.now() < rateLimitUntilRef.current) return;
    
    // 1. Check in-memory pending
    const memoryPending = [...pendingMessagesRef.current];
    
    // 2. Fetch pending from DB (cross-session)
    const dbPending = await chatDb.getAllPendingMessages(ownerId);
    
    // Merge and sort by creation time (crucial for systematic sequence)
    const allPending = [...memoryPending];
    dbPending.forEach(dbMsg => {
      if (!allPending.some(p => p.tempId === dbMsg.tempId)) {
        allPending.push(dbMsg);
      }
    });

    // Sort by tempId or createdAt (tempId is uuid, so let's use createdAt or assumed sequence)
    // Actually, we should use the order they were pushed to local state.
    allPending.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (allPending.length > 0) {
      // Process SEQUENTIALLY to preserve order (User Request: "systematic sequence")
      for (const msg of allPending) {
        try {
          // Wrapped in a Promise to await the socket ACK
          await new Promise<void>((resolve, reject) => {
            socket.emit('chat:send', msg, async (ack: any) => {
              if (ack?.success) {
                updateChatMessages(msg.chatId, prev => prev.map(m => 
                  (m.tempId === msg.tempId) ? { ...m, _id: ack._id, status: 'sent' } : m
                ));
                await chatDb.updateMessage(msg.tempId, { _id: ack._id, status: 'sent' });
                pendingMessagesRef.current = pendingMessagesRef.current.filter(p => p.tempId !== msg.tempId);
                resolve();
              } else if (ack?.error === 'rate_limited') {
                // Back off retries to avoid hammering server and repeated rate-limit banners.
                rateLimitUntilRef.current = Date.now() + 15000;
                reject('rate_limited');
              } else {
                reject(ack?.error || 'Failed to send');
              }
            });
          });
        } catch (err) {
          if (err !== 'rate_limited') {
            console.error('[Queue] Stop sequence due to error:', err);
          }
          break; // Stop processing further messages to maintain order
        }
      }
    }
  }, [socket.connected, ownerId, updateChatMessages]);

  useEffect(() => {
    if (socket.connected) {
      retryPendingMessages();
      const timer = setInterval(retryPendingMessages, 10000);
      return () => clearInterval(timer);
    }
  }, [socket.connected, retryPendingMessages]);

  useEffect(() => {
    const handleReconnect = () => {
      if (user?._id) {
        // Join user-specific room for private notifications with JWT verification
        socket.emit('join', { userId: user._id, token });
        if (orgId) socket.emit('join-org', orgId);
      }
      if (chatId && document.visibilityState === 'visible') {
        socket.emit('chat:join', chatId);
        socket.emit('chat:read', { chatId, userId: user?._id });
        fetchMessages(chatId);
      }
      fetchChats();
    };

    // Initial connection
    if (socket.connected) {
      handleReconnect();
    }
    
    socket.on('connect', handleReconnect);
    return () => { socket.off('connect', handleReconnect); };
  }, [socket, user?._id, token, orgId, chatId]);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
      socket.emit('chat:join', chatId);
      if (document.visibilityState === 'visible') {
        socket.emit('chat:read', { chatId, userId: ownerId });
      }
      setChats(prev => prev.map(c => c._id === chatId ? { ...c, unreadCount: 0 } : c));
    }
    
    // Cleanup room membership when chatId changes
    return () => {
      if (chatId) {
        socket.emit('chat:leave', chatId);
      }
    };
  }, [chatId, socket, ownerId, fetchMessages]);

  const currentChatIdRef = useRef<string | undefined>(chatId);
  useEffect(() => {
    currentChatIdRef.current = chatId;
  }, [chatId]);

  // Use refs for functions to avoid re-running the effect
  const decryptMsgRef = useRef(decryptMsg);
  const fetchChatsRef = useRef(fetchChats);
  const getGroupAESKeyRef = useRef(getGroupAESKey);
  const updateChatMessagesRef = useRef(updateChatMessages);
  
  useEffect(() => {
    decryptMsgRef.current = decryptMsg;
  }, [decryptMsg]);
  
  useEffect(() => {
    fetchChatsRef.current = fetchChats;
  }, [fetchChats]);
  
  useEffect(() => {
    getGroupAESKeyRef.current = getGroupAESKey;
  }, [getGroupAESKey]);
  
  useEffect(() => {
    updateChatMessagesRef.current = updateChatMessages;
  }, [updateChatMessages]);

  // ─── Socket Event Listeners ───────────────────────────
  // Use a global ref-like pattern to ensure we only have ONE set of global listeners
  // even if multiple components use this hook.
  useEffect(() => {
    if (!socket || !ownerId) return;

    // We only want to attach these listeners ONCE globally.
    // However, since handleNewMessage depends on the current state/refs, 
    // it's tricky. But for unread counts and notifications, it should be global.

    const handleMention = ({ senderName, text }: any) => {
      // Only show if not looking at the chat
      if (document.visibilityState !== 'visible') {
        useToastStore.getState().addToast({
          type: 'info',
          title: 'New Mention',
          message: `${senderName} mentioned you: "${text}"`
        });
      }
    };

    socket.on('chat:mention', handleMention);

    // Deduplication: prevent processing the same message twice 
    // (received from both chat room and personal room)
    const processedMsgIds = new Set<string>();
    const DEDUP_CLEANUP_INTERVAL = 30000; // Clean up every 30s
    const dedupCleanup = setInterval(() => processedMsgIds.clear(), DEDUP_CLEANUP_INTERVAL);

    const handleNewMessage = async (msg: any) => {
      // Dedup: use _id or tempId as unique key
      const dedupKey = msg._id || msg.tempId;
      if (dedupKey && processedMsgIds.has(dedupKey)) {
        return; // Already processed this message
      }
      if (dedupKey) processedMsgIds.add(dedupKey);

      // Fire tone immediately when a new incoming message arrives.
      if (msg.senderId !== user?._id) {
        playIncomingTone();
      }

      // Update chat list immediately for maximum responsiveness
      const updateChatList = async (displayMsg: any, isDecrypted: boolean) => {
        let needsFetch = false;
        
        setChats(prev => {
          const isCurrentlyOpen = String(msg.chatId) === String(currentChatIdRef.current);
          const isVisible = document.visibilityState === 'visible';
          const exists = prev.some(c => String(c._id) === String(msg.chatId));
          
          if (isCurrentlyOpen && msg.senderId !== ownerId && isVisible) {
            socket.emit('chat:read', { chatId: msg.chatId, userId: ownerId });
          }

          if (!exists) {
            needsFetch = true;
            // For encrypted messages, show placeholder instead of raw encrypted text
            const displayMessage = isDecrypted 
              ? (stripHtml(displayMsg.message).substring(0, 100) || 'Message sent')
              : (msg.encrypted ? '[Encrypted]' : (msg.message || 'New message'));
            
            const newChat = {
              _id: msg.chatId,
              lastMessage: displayMessage,
              lastMessageAt: msg.createdAt,
              updatedAt: msg.createdAt,
              unreadCount: isCurrentlyOpen || msg.senderId === ownerId ? 0 : 1,
              lastMessageIv: msg.iv,
              lastMessageEncryptedKeys: msg.encryptedKeys,
              type: msg.chatType || 'DIRECT',
              members: msg.members || [],
              _previewDecrypted: isDecrypted
            };
            const newList = [newChat, ...prev];
            const sorted = newList.sort((a, b) => {
              const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
              const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
              return tB - tA;
            });
            return sorted;
          }

          const newList = prev.map(c =>
            String(c._id) === String(msg.chatId)
              ? { 
                  ...c, 
                  lastMessage: isDecrypted 
                    ? (stripHtml(displayMsg.message).substring(0, 100) || 'Message sent')
                    : (msg.encrypted ? '[Encrypted]' : (msg.message || 'New message')),
                  lastMessageAt: msg.createdAt, 
                  updatedAt: msg.createdAt,
                  unreadCount: isCurrentlyOpen || msg.senderId === ownerId ? 0 : (c.unreadCount || 0) + 1,
                  lastMessageIv: msg.iv,
                  lastMessageEncryptedKeys: msg.encryptedKeys,
                  _previewDecrypted: isDecrypted || c._previewDecrypted // Keep decrypted if already so
                }
              : c
          );

          const sorted = newList.sort((a, b) => {
            const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
            const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
            return tB - tA;
          });
          return sorted;
        });

        // Trigger side effects outside of state updates
        if (needsFetch) {
          fetchChatsRef.current();
        }
        
        // Background DB persistence
        setTimeout(async () => {
          const currentChats = useChatStore.getState().chats;
          await chatDb.saveChats(currentChats, ownerId);
        }, 0);
      };

      // E2E: Decrypt incoming message FIRST before any UI updates
      let decrypted = msg;
      if (msg.encrypted) {
        decrypted = await decryptMsgRef.current(msg);
      }

      // Now update sidebar with the FINAL decrypted text (no flicker)
      // For sender's own messages: skip sidebar update (optimistic update already did it)
      if (String(msg.senderId) !== String(ownerId)) {
        updateChatList(decrypted, decrypted._decrypted || !msg.encrypted);
      } else {
        // For own messages, still update to sync _id and metadata but keep the existing preview text
        setChats(prev => {
          const updated = prev.map(c =>
            String(c._id) === String(msg.chatId)
              ? { 
                  ...c, 
                  lastMessageAt: msg.createdAt, 
                  updatedAt: msg.createdAt,
                  // Don't overwrite lastMessage — optimistic update already set it correctly
                }
              : c
          );
          return updated.sort((a, b) => {
            const tA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
            const tB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
            return tB - tA;
          });
        });
      }

      // Update message list and deduplicate
      updateChatMessagesRef.current(msg.chatId, prev => {
        const exists = prev.some(m => (String(m._id) === String(msg._id) && msg._id) || (m.tempId === msg.tempId && msg.tempId));
        if (exists) {
          if (String(msg.senderId) === String(ownerId)) {
            return prev.map(m => (m.tempId === msg.tempId) ? { 
              ...m, 
              ...decrypted, 
              message: decrypted._decrypted ? decrypted.message : m.message,
              _decrypted: decrypted._decrypted || m._decrypted
            } : m);
          }
          return prev;
        }
        return [decrypted, ...prev].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      });

      // Cleanup temp messages and persist
      if (msg.tempId && msg._id && msg.senderId === ownerId) {
        await chatDb.deleteMessage(msg.tempId);
      }
      const currentMsgs = messagesMapRef.current[msg.chatId] || [];
      const existingMsg = currentMsgs.find((m: any) =>
        (msg._id && String(m._id) === String(msg._id)) ||
        (msg.tempId && String(m.tempId) === String(msg.tempId))
      );
      const bestVersionToPersist = (existingMsg && existingMsg._decrypted && !decrypted._decrypted)
        ? existingMsg
        : decrypted;
      await chatDb.saveMessage(bestVersionToPersist, ownerId);
      
      // Auto-cache media if present
      if (bestVersionToPersist.mediaUrl) {
        cacheMedia(bestVersionToPersist.mediaUrl);
      }

      // System Notifications
      if (msg.chatId !== currentChatIdRef.current || document.visibilityState !== 'visible') {
        if (msg.senderId !== ownerId && 'Notification' in window && Notification.permission === 'granted') {
          const notification = new Notification(`New message from ${msg.senderName}`, {
            body: (decrypted.message && decrypted._decrypted) ? stripHtml(decrypted.message).substring(0, 100) : (msg.type === 'TEXT' ? 'Sent a message' : `Sent a ${msg.type.toLowerCase()}`),
            icon: '/favicon.svg',
            tag: msg.chatId,
            silent: false,
            requireInteraction: false
          });
          notification.onclick = () => { window.focus(); window.location.hash = `#/chats/${msg.chatId}`; };
        }
      }
    };

    const handleTypingUpdate = (data: any) => {
      if (data.chatId === currentChatIdRef.current) {
        setTypingUsers((data.users || []).filter((u: string) => u !== user?.firstName));
      }
    };

    const handleMessageEdited = async (data: any) => {
      // For own edits, local optimistic text is source of truth.
      // Avoid re-decrypting our own encrypted payload echoed by socket.
      if (String(data.senderId) === String(ownerId)) {
        updateChatMessagesRef.current(data.chatId, prev => prev.map(m =>
          String(m._id) === String(data.messageId) ? { ...m, isEdited: true, _decrypted: true } : m
        ));
        return;
      }

      const existingEditedMsg = (messagesMapRef.current[data.chatId] || []).find((m: any) =>
        String(m._id) === String(data.messageId)
      );
      let plaintext = existingEditedMsg?.message || data.text;
      // E2E: Decrypt edited message
      if (data.encrypted && privateKeyRef.current) {
        try {
          if (data.encryptedKeys) {
            const keys = typeof data.encryptedKeys === 'string'
              ? JSON.parse(data.encryptedKeys)
              : data.encryptedKeys;
            const myKey = keys?.[ownerId] || keys?.[String(ownerId)] || (keys?.get ? keys.get(ownerId) : null);
            if (myKey) {
              plaintext = await decryptMessage(data.text, data.iv, myKey, privateKeyRef.current);
            }
          } else if (data.iv) {
            const groupKey = await getGroupAESKeyRef.current(data.chatId);
            if (groupKey) {
              plaintext = await decryptGroupMessage(data.text, data.iv, groupKey);
            }
          }
        } catch (err) {
          console.warn('[E2E] Failed to decrypt edited message, keeping previous plaintext if available');
        }
      }
      updateChatMessagesRef.current(data.chatId, prev => prev.map(m =>
        String(m._id) === String(data.messageId) ? { ...m, message: plaintext, isEdited: true, _decrypted: true } : m
      ));
      chatDb.updateMessage(data.messageId, { message: plaintext, isEdited: true });

      // Update sidebar preview
      const previewText = stripHtml(plaintext).substring(0, 100) || 'Message edited';
      setChats(prev => {
        const updated = prev.map(c => 
          String(c._id) === String(data.chatId) 
            ? { ...c, lastMessage: previewText, lastMessageAt: new Date().toISOString(), _previewDecrypted: true, lastMessageIv: undefined } 
            : c
        );
        chatDb.saveChats(updated, ownerId);
        return updated;
      });
    };


    const handleMessageDeleted = (data: any) => {
      updateChatMessagesRef.current(data.chatId, prev => prev.map(m =>
        String(m._id) === String(data.messageId)
          ? { ...m, isDeleted: true, message: '', mediaUrl: undefined, fileName: undefined, fileSize: undefined }
          : m
      ));
      chatDb.updateMessage(data.messageId, { isDeleted: true, message: '', mediaUrl: undefined, fileName: undefined, fileSize: undefined });

      // Update sidebar preview
      setChats(prev => {
        const updated = prev.map(c => 
          String(c._id) === String(data.chatId) 
            ? { ...c, lastMessage: 'Message deleted by its author', lastMessageAt: new Date().toISOString(), _previewDecrypted: true, lastMessageIv: undefined } 
            : c
        );
        chatDb.saveChats(updated, ownerId);
        return updated;
      });
    };


    const handleMembersChanged = (_data: any) => {
      fetchChatsRef.current();
    };

    const handleMessagesRead = (data: any) => {
      // Bulk update read status locally
      // data.messageIds: string[], data.readerId: string
      updateChatMessagesRef.current(data.chatId, prev => prev.map(m =>
        data.messageIds.some((id: string) => String(id) === String(m._id))
          ? { ...m, readBy: [...new Set([...(m.readBy || []), data.readerId])] }
          : m
      ));
    };

    const handleUnreadReset = (data: any) => {
      if (!data?.chatId) return;
      // Clear unreadCount for the reader in real-time
      setChats(prev => {
        const next = prev.map(c => 
          String(c._id) === String(data.chatId) ? { ...c, unreadCount: 0 } : c
        );
        // Persist instantly to prevent stale loads on refresh
        chatDb.saveChats(next, ownerId);
        return next;
      });
    };

    const handleUserStatus = (data: any) => {
      setOnlineStatuses(prev => ({
        ...prev,
        [data.userId]: { isOnline: data.isOnline, lastActive: data.lastActive }
      }));
    };

    // ─── Visibility & Presence Logic ──────────────────────
    const updatePresence = () => {
      const isVisible = document.visibilityState === 'visible';
      socket.emit('user:activity', { 
        userId: user?._id, 
        orgId, 
        isOnline: isVisible 
      });

      // If we just became visible and have an active chat, mark as read
      if (isVisible && currentChatIdRef.current) {
        socket.emit('chat:read', { chatId: currentChatIdRef.current, userId: user?._id });
      }
    };

    document.addEventListener('visibilitychange', updatePresence);
    window.addEventListener('focus', updatePresence);
    window.addEventListener('blur', updatePresence);

    // Set initial presence
    updatePresence();

    const handleChatError = (data: any) => {
      const msgText = String(data?.message || '');
      const isRateLimit = /rate[\s_-]?limit|too many|rate_limited/i.test(msgText);
      if (isRateLimit) {
        // User requested to avoid recurring rate-limit banner in UI.
        const now = Date.now();
        if (now - lastRateLimitAtRef.current < 30000) return;
        lastRateLimitAtRef.current = now;
        return;
      }
      setError(msgText);
      setTimeout(() => setError(null), 5000);
    };

    socket.on('chat:message', handleNewMessage);
    socket.on('chat:typing_update', handleTypingUpdate);
    socket.on('chat:message_edited', handleMessageEdited);
    socket.on('chat:message_deleted', handleMessageDeleted);
    socket.on('chat:members_changed', handleMembersChanged);
    socket.on('chat:messages_read', handleMessagesRead);
    socket.on('chat:unread_reset', handleUnreadReset);
    socket.on('user:status_change', handleUserStatus);
    socket.on('chat:error', handleChatError);

    return () => {
      socket.off('chat:mention', handleMention);
      socket.off('chat:message', handleNewMessage);
      socket.off('chat:typing_update', handleTypingUpdate);
      socket.off('chat:message_edited', handleMessageEdited);
      socket.off('chat:message_deleted', handleMessageDeleted);
      socket.off('chat:members_changed', handleMembersChanged);
      socket.off('chat:messages_read', handleMessagesRead);
      socket.off('chat:unread_reset', handleUnreadReset);
      socket.off('user:status_change', handleUserStatus);
      socket.off('chat:error', handleChatError);
      document.removeEventListener('visibilitychange', updatePresence);
      window.removeEventListener('focus', updatePresence);
      window.removeEventListener('blur', updatePresence);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current);
      clearInterval(dedupCleanup);
    };
  }, [socket, ownerId]); // Only depend on socket and ownerId to prevent frequent re-runs

  return {
    messages,
    chats,
    loading,
    typingUsers,
    error,
    onlineStatuses,
    e2eReady,
    totalUnreadCount,
    sendMessage,
    editMessage,
    deleteMessage,
    deleteConversation,
    createDirectChat,
    createGroupChat,
    exitGroup,
    addGroupMembers,
    removeGroupMember,
    transferAdmin,
    deleteGroup,
    uploadFile,
    fetchMessages,
    fetchChats,
    handleKeyPress,
    setError
  };
};
