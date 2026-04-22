import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useToastStore } from '../store/toastStore';
import {
  Image as ImageIcon,
  Video,
  Search,
  AtSign,
  MessagesSquare,
  ChevronLeft,
  Plus,
  Briefcase,
  ChevronDown,
  Paperclip,
  Check,
  X,
  Users as UsersIcon,
  Trash2,
  LogOut,
  Shield,
  UserMinus,
  UserPlus,
  FileText,
  AlertCircle,
  Send,
  CheckCheck,
  Phone,
  Download,
  Edit2,
  BellOff,
  Baseline,
  Strikethrough,
  Heading1,
  Heading2,
  Smile,
  Palette,
  Reply,
  Copy
} from 'lucide-react';
import EmojiPicker, { Theme as EmojiTheme, EmojiStyle } from 'emoji-picker-react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Color from '@tiptap/extension-color';
import { TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import { usePermissions } from '../hooks/usePermissions';
import { useChat } from '../services/useChat';
import { chatDb } from '../services/chatDb';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { getSocket } from '../services/socket';
import { useProjectStore } from '../store/projectStore';
import { cn } from '../utils/cn';
import api from '../services/api';
import { CreateChatModal } from '../modules/chat/CreateChatModal';
import { Sidebar as MainSidebar } from '../modules/dashboard/Sidebar';
import { useCallStore } from '../store/callStore';

const resolveAvatar = (url?: string, seed?: string) => {
  if (!url) {
    if (!seed) return `https://api.dicebear.com/7.x/initials/svg?seed=U`;
    return `https://api.dicebear.com/7.x/initials/svg?seed=${seed}`;
  }
  // Handle Base64 and absolute URLs
  if (url.startsWith('data:') || url.startsWith('http')) return url;
  // Prefix relative paths with API URL
  return `${import.meta.env.VITE_API_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const stripHtml = (html: string) => {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.body.textContent || "";
};

// ─── Local-First Media Component ──────────────────────────
const ChatMedia = ({ url, type, className }: { url: string, type: string, className?: string }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const blob = await chatDb.getMediaBlob(url);
        if (blob && active) {
          setBlobUrl(URL.createObjectURL(blob));
        }
      } catch (err) {
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [url]);

  const finalUrl = blobUrl || (url.startsWith('/') ? `${import.meta.env.VITE_API_URL}${url}` : url);

  if (loading && !blobUrl) {
    return <div className={cn(className, "animate-pulse bg-zinc-200/50 dark:bg-zinc-800/50 min-h-[150px] w-full flex items-center justify-center")}>
      <ImageIcon className="w-8 h-8 text-muted/30" />
    </div>;
  }

  if (type === 'IMAGE' || type === 'GIF') {
    return <img src={finalUrl} alt="" className={className} />;
  }
  if (type === 'VIDEO') {
    return <video src={finalUrl} controls className={className} />;
  }
  return null;
};

const getMediaCaption = (msg: any) => {
  if (!msg?.message) return '';
  const plain = stripHtml(msg.message).trim();
  if (!plain) return '';
  if (/^Sent\s+(image|video|gif|file)$/i.test(plain)) return '';
  return plain;
};

export default function ChatPage() {
  const navigate = useNavigate();
  const { id: urlChatId } = useParams();
  const { user, currentOrg } = useAuthStore();
  const { projects } = useProjectStore();
  const { isAdmin: isOrgAdmin, canModify } = usePermissions();
  const { addToast } = useToastStore();
  const [selectedChat, setSelectedChat] = useState<any>(null);
  const { ongoingByChat } = useCallStore();
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'All' | 'Direct' | 'Groups'>('All');
  const [isProjectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [mutedChatIds, setMutedChatIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(`muted_chats_${user?._id}`) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user?._id) {
      localStorage.setItem(`muted_chats_${user._id}`, JSON.stringify(mutedChatIds));
    }
  }, [mutedChatIds, user?._id]);

  const toggleMute = (chatId: string) => {
    setMutedChatIds(prev =>
      prev.includes(chatId) ? prev.filter(id => id !== chatId) : [...prev, chatId]
    );
  };

  const {
    messages,
    chats,
    loading,
    typingUsers,
    error,
    onlineStatuses,
    sendMessage,
    editMessage,
    deleteMessage,
    deleteConversation,
    createDirectChat,
    exitGroup,
    addGroupMembers,
    removeGroupMember,
    transferAdmin,
    deleteGroup,
    uploadFile,
    fetchChats,
    handleKeyPress,
    setError
  } = useChat(selectedChat?._id);

  const [isSwitching, setIsSwitching] = useState(false);

  // Transition Lock for Switching
  useEffect(() => {
    if (selectedChat?._id) {
      setIsSwitching(true);
      const timer = setTimeout(() => setIsSwitching(false), 450);
      // Double tap read emission on chat select
      getSocket().emit('chat:read', { chatId: selectedChat._id, userId: user?._id });
      return () => clearTimeout(timer);
    }
  }, [selectedChat?._id]);

  const [inputText, setInputText] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);
  const [editingMsg, setEditingMsg] = useState<any>(null);
  const [showMentionUI, setShowMentionUI] = useState<'NONE' | 'USER' | 'TICKET'>('NONE');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState<string | null>(null);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<string | null>(null);
  const [confirmTransferAdmin, setConfirmTransferAdmin] = useState<string | null>(null);
  const [pendingImages, setPendingImages] = useState<Array<{ id: string; file: File; previewUrl: string }>>([]);
  const [isSendingMedia, setIsSendingMedia] = useState(false);

  const onEmojiClick = (emojiData: any) => {
    editor?.chain().focus().insertContent(emojiData.emoji).run();
    setShowEmoji(false);
  };

  // ─── TipTap Setup ──────────────────────────────────────────
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({
        placeholder: 'Write Your Message',
        emptyEditorClass: 'is-editor-empty',
      }),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'outline-none px-6 py-4 text-[14px] min-h-[56px] max-h-40 overflow-y-auto text-main placeholder:text-muted whitespace-pre-wrap break-words prose dark:prose-invert max-w-none',
      },
      handleKeyDown: (_, event) => {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          handleSend();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      setInputText(html);
      handleKeyPress();

      // Detect @mention trigger
      const { selection } = editor.state;
      const textAfterCursor = editor.state.doc.textBetween(selection.from - 20, selection.from, "\n", "\n");
      const mentionMatch = textAfterCursor.match(/@(\w*)$/);

      if (mentionMatch) {
        setMentionSearch(mentionMatch[1].toLowerCase());
        setShowMentionUI('USER');
      } else {
        setShowMentionUI('NONE');
        setMentionSearch('');
      }
    },
  });

  // Keep inputText in sync if needed (e.g. when editing or clearing)
  useEffect(() => {
    if (editor && inputText === '') {
      editor.commands.setContent('');
    }
  }, [inputText, editor]);

  useEffect(() => {
    if (editor && editingMsg) {
      editor.commands.setContent(editingMsg.message || '');
    }
  }, [editingMsg, editor]);

  const [orgUsers, setOrgUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [mentionSearch, setMentionSearch] = useState('');

  const [showColorPicker, setShowColorPicker] = useState(false);
  const [colorMode, setColorMode] = useState<'text' | 'highlight'>('text');

  const highlightColors = [
    { name: 'Red', color: '#ef4444' },
    { name: 'Blue', color: '#3b82f6' },
    { name: 'Green', color: '#10b981' },
    { name: 'Yellow', color: '#eab308' },
    { name: 'Purple', color: '#8b5cf6' },
    { name: 'Orange', color: '#f59e0b' },
    { name: 'Pink', color: '#ec4899' },
    { name: 'Indigo', color: '#6366f1' },
    { name: 'Emerald', color: '#059669' },
    { name: 'Rose', color: '#f43f5e' },
    { name: 'Slate', color: '#64748b' },
    { name: 'White', color: '#ffffff' },
  ];

  const applyColor = (hex: string) => {
    if (colorMode === 'text') {
      editor?.chain().focus().setColor(hex).run();
    } else {
      editor?.chain().focus().setHighlight({ color: hex }).run();
    }
    setShowColorPicker(false);
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const pendingImagesRef = useRef<Array<{ id: string; file: File; previewUrl: string }>>([]);

  const orgId = typeof currentOrg === 'string' ? currentOrg : (currentOrg as any)?._id;
  const isGroupOwner = String(selectedChat?.admin) === String(user?._id);
  const canManageGroup = isOrgAdmin || isGroupOwner;
  const ongoingCallForSelectedChat = selectedChat?._id ? ongoingByChat[String(selectedChat._id)] : null;
  const shouldShowJoinNowBanner = !!(
    ongoingCallForSelectedChat?.active &&
    ongoingCallForSelectedChat?.initiatorId &&
    String(ongoingCallForSelectedChat.initiatorId) !== String(user?._id)
  );

  useEffect(() => {
    if (orgId) {
      api.get('/organizations/members').then((res: any) => {
        if (res.success) setOrgUsers(res.data.filter((u: any) => u._id !== user?._id && u.status === 'ACTIVE'));
      }).catch((err: any) => console.error('Fetch users failed', err));
    }
  }, [orgId, user?._id]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProjectDropdownOpen(false);
      }
      if (emojiRef.current && !emojiRef.current.contains(event.target as Node)) {
        setShowEmoji(false);
      }
      if (colorPickerRef.current && !colorPickerRef.current.contains(event.target as Node)) {
        setShowColorPicker(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync selectedChat with URL
  useEffect(() => {
    if (urlChatId && chats.length > 0) {
      const found = chats.find((c: any) => c._id === urlChatId);
      if (found && (!selectedChat || selectedChat._id !== urlChatId)) {
        setSelectedChat(found);
      }
    } else if (!urlChatId) {
      setSelectedChat(null);
    }
  }, [urlChatId, chats]);

  // Update URL when chat is selected manually
  const selectChat = (chat: any) => {
    if (chat?._id) {
      navigate(`/chats/${chat._id}`);
      setSelectedChat(chat);
      
      // Instantly clear unread count in local store for a snappy UI
      const currentChats = useChatStore.getState().chats;
      const updatedChats = currentChats.map((c: any) => 
        String(c._id) === String(chat._id) ? { ...c, unreadCount: 0 } : c
      );
      useChatStore.getState().setChats(updatedChats);
      
      // Notify server immediately
      getSocket().emit('chat:read', { chatId: chat._id, userId: user?._id });
    } else {
      navigate('/chats');
      setSelectedChat(null);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]); // Only scroll to bottom when length changes, not on every update

  const scrollToMessage = (msgId: string) => {
    if (!msgId) return;
    const element = document.getElementById(`msg-${msgId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Highlight with a pulse animation
      element.style.transition = 'all 0.3s ease';
      element.style.backgroundColor = 'rgba(59, 130, 246, 0.15)';
      element.style.borderRadius = '12px';
      element.style.transform = 'scale(1.01)';
      setTimeout(() => {
        element.style.backgroundColor = 'transparent';
        element.style.transform = 'scale(1)';
        setTimeout(() => {
          element.style.transition = '';
        }, 300);
      }, 1500);
    }
  };

  // ─── Get chat display name ────────────────────────────────
  const getChatName = (chat: any) => {
    if (!chat) return 'Chat';
    if (chat.type === 'GROUP') return chat.name || 'Group';
    const other = chat.members?.find((m: any) => (m._id || m) !== user?._id);
    if (other?.firstName) return `${other.firstName} ${other.lastName}`;
    return chat.name || 'Chat';
  };

  const getChatAvatar = (chat: any) => {
    if (!chat) return resolveAvatar();
    if (chat.avatar) return resolveAvatar(chat.avatar);
    if (chat.type === 'DIRECT') {
      const other = chat.members?.find((m: any) => (m._id || m) !== user?._id);
      return resolveAvatar(other?.avatarUrl, other?.firstName || 'U');
    }
    return resolveAvatar(undefined, chat.name || 'G');
  };

  const handleDownload = async (url: string, fileName: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      // Fallback: just open in new tab if blob fetch fails
      window.open(url, '_blank');
    }
  };

  const handleSend = async () => {
    const content = editor?.getHTML() || '';
    const isEditorEmpty = content === '<p></p>' || !stripHtml(content).trim();
    if (!selectedChat) return;
    if (isEditorEmpty && pendingImages.length === 0) return;

    if (editingMsg) {
      await editMessage(editingMsg._id, content);
      setEditingMsg(null);
      editor?.commands.setContent('');
      setInputText('');
      return;
    }

    if (pendingImages.length > 0) {
      setIsSendingMedia(true);
      const caption = isEditorEmpty ? '' : content;
      let sentAny = false;
      for (let i = 0; i < pendingImages.length; i++) {
        const img = pendingImages[i];
        const uploaded = await uploadFile(img.file);
        if (uploaded) {
          sendMessage(selectedChat._id, i === 0 ? caption : '', 'IMAGE', {
            mediaUrl: uploaded.url,
            fileName: uploaded.fileName,
            fileSize: uploaded.fileSize
          });
          sentAny = true;
        }
      }

      if (sentAny) {
        pendingImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
        setPendingImages([]);
        setInputText('');
        setReplyTo(null);
        setShowMentionUI('NONE');
        setMentionSearch('');
        editor?.commands.setContent('');
      }
      setIsSendingMedia(false);
      return;
    }


    // Extract @mentions more reliably
    const textContent = stripHtml(content);
    const mentionRegex = /@(\w+)/g;
    const tags: string[] = [];
    let match;

    // Use either org users or chat members depending on context
    const lookupList = selectedChat?.type === 'GROUP' ? selectedChat.members : orgUsers;

    while ((match = mentionRegex.exec(textContent)) !== null) {
      const name = match[1].toLowerCase();
      const mentioned = lookupList.find((m: any) => {
        const u = typeof m === 'object' ? m : orgUsers.find(ou => ou._id === m);
        return u?.firstName?.toLowerCase() === name || u?.lastName?.toLowerCase() === name;
      });
      if (mentioned) {
        const uid = typeof mentioned === 'object' ? mentioned._id : mentioned;
        if (!tags.includes(uid)) tags.push(uid);
      }
    }

    const sanitizedReplyToSnippet = replyTo?.type === 'TEXT'
      ? stripHtml(replyTo?.message || '').substring(0, 100) || 'Message'
      : replyTo?.type ? `[${replyTo.type.charAt(0) + replyTo.type.slice(1).toLowerCase()}]` : 'Message';

    sendMessage(selectedChat._id, content, 'TEXT', {
      replyTo: replyTo?._id || replyTo?.tempId,
      replyToContext: replyTo ? {
        messageId: replyTo._id || replyTo.tempId,
        senderName: replyTo.senderName,
        message: sanitizedReplyToSnippet
      } : undefined,
      tags
    });
    setInputText('');
    setReplyTo(null);
    setShowMentionUI('NONE');
    setMentionSearch('');
    editor?.commands.setContent('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, _type: 'IMAGE' | 'VIDEO' | 'FILE') => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0 || !selectedChat) return;

    if (_type === 'IMAGE') {
      const imageFiles = files.filter((file) => file.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        e.target.value = '';
        return;
      }

      const availableSlots = Math.max(0, 6 - pendingImages.length);
      if (availableSlots === 0) {
        setError('You can attach up to 6 images at once');
        e.target.value = '';
        return;
      }

      const selectedLimited = imageFiles.slice(0, availableSlots);
      const tooLarge = selectedLimited.find((file) => file.size > 5 * 1024 * 1024);
      if (tooLarge) {
        setError('Each image must be under 5MB');
        e.target.value = '';
        return;
      }

      const newPending = selectedLimited.map((file) => ({
        id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file)
      }));
      setPendingImages((prev) => [...prev, ...newPending]);
      if (imageFiles.length > availableSlots) {
        setError('Only 6 images can be attached at once');
      } else {
        setError(null);
      }
      e.target.value = '';
      return;
    }

    const file = files[0];
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5MB limit');
      e.target.value = '';
      return;
    }
    const uploaded = await uploadFile(file);
    if (uploaded) {
      const msgType = file.type.startsWith('video/') ? 'VIDEO'
        : file.type === 'image/gif' ? 'GIF'
          : 'FILE';
      sendMessage(selectedChat._id, file.name, msgType, {
        mediaUrl: uploaded.url,
        fileName: uploaded.fileName,
        fileSize: uploaded.fileSize
      });
    }
    e.target.value = '';
  };

  const removePendingImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((img) => img.id !== id);
    });
  };

  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);

  useEffect(() => {
    return () => {
      pendingImagesRef.current.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, []);

  const startDirectMessage = async (targetUserId: string) => {
    // First check if chat exists in current store to open instantly
    const existing = chats.find(c =>
      c.type === 'DIRECT' && c.members?.some((m: any) => String(m._id || m) === String(targetUserId))
    );

    if (existing) {
      selectChat(existing);
      setUserSearch('');
      return;
    }

    // If not in store, create/fetch from server
    try {
      const chat = await createDirectChat(targetUserId);
      if (chat) {
        selectChat(chat);
        // Add to breadcrumbs or force a re-fetch if needed
        setUserSearch('');
      }
    } catch (err) {
      console.error('Failed to start chat', err);
    }
  };


  const handleDeleteMsg = async (msgId: string) => {

    await deleteMessage(msgId);
    setConfirmDelete(null);
  };

  const handleDeleteConversation = async (chatId: string) => {
    const chat = chats.find(c => c._id === chatId);
    if (chat?.type === 'GROUP') {
      const amIMember = chat.members?.some((m: any) => String(m._id || m) === String(user?._id));
      if (amIMember) {
        addToast({
          title: 'Security Protocol',
          message: 'You must "Exit" the group before removing it from your list.',
          type: 'error'
        });
        setConfirmDeleteChat(null);
        return;
      }
    }
    await deleteConversation(chatId);
    if (selectedChat?._id === chatId) setSelectedChat(null);
    setConfirmDeleteChat(null);
  };

  // ─── Filters ──────────────────────────────────────────────
  const selectedProjectName = selectedProjectId === 'all' || !projects.length
    ? 'All Projects'
    : projects.find((p: any) => p._id === selectedProjectId)?.name || 'All Projects';

  const filteredChats = (chats || [])
    .filter(c => {
      if (!c) return false;
      const matchesTab = activeTab === 'All' || (activeTab === 'Direct' && c.type === 'DIRECT') || (activeTab === 'Groups' && c.type === 'GROUP');
      const matchesProject = selectedProjectId === 'all' || c.type === 'DIRECT' || c.projectId === selectedProjectId;
      return matchesTab && matchesProject;
    })
    .sort((a, b) => {
      const timeA = new Date(a.lastMessageAt || a.updatedAt || 0).getTime();
      const timeB = new Date(b.lastMessageAt || b.updatedAt || 0).getTime();
      return timeB - timeA;
    });

  const filteredUsers = orgUsers.filter(u =>
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  // canManageGroup already defined above

  return (
    <div className="flex h-screen bg-main overflow-hidden font-inter text-main">
      <style dangerouslySetInnerHTML={{ __html: `
        .rich-text-content {
          font-size: 14px;
          line-height: 1.6;
        }
        .rich-text-content h1 {
          font-size: 1.8rem !important;
          font-weight: 900 !important;
          margin: 10px 0 6px 0 !important;
          line-height: 1.1 !important;
          color: inherit !important;
          letter-spacing: -0.02em !important;
          display: block !important;
        }
        .rich-text-content h2 {
          font-size: 1.4rem !important;
          font-weight: 800 !important;
          margin: 8px 0 4px 0 !important;
          line-height: 1.2 !important;
          color: inherit !important;
          display: block !important;
        }
        .rich-text-content s, .rich-text-content strike {
          text-decoration: line-through !important;
          text-decoration-thickness: 2.5px !important;
          opacity: 0.65 !important;
        }
        .rich-text-content strong, .rich-text-content b {
          font-weight: 900 !important;
          color: inherit !important;
        }
        .rich-text-content p {
          margin: 0 !important;
          line-height: 1.6 !important;
        }
        .rich-text-content mark {
          background-color: var(--highlight-color, rgba(251, 191, 36, 0.45));
          color: inherit;
          padding: 1px 4px !important;
          border-radius: 4px !important;
          font-weight: 700 !important;
          box-decoration-break: clone;
          -webkit-box-decoration-break: clone;
        }
      `}} />
      <MainSidebar />

      <main className="flex-1 flex overflow-hidden min-w-0">

        {/* ─── LEFT SIDEBAR ──────────────────────────────────── */}
        <div className={cn(
          'w-[340px] flex flex-col bg-card shrink-0 border-r border-main shadow-2xl',
          selectedChat ? 'hidden md:flex' : 'flex'
        )}>
          <div className="pt-8 px-5 space-y-5">
            <div className="flex flex-col gap-1.5 mb-2">
              <h1 className="text-[18px] font-black uppercase tracking-[0.25em] text-main flex items-center gap-3">
                <span className="w-2 h-7 bg-blue-500 rounded-full" />
                Messages
              </h1>
              <p className="text-[9px] font-black uppercase tracking-[0.4em] text-muted ml-5 opacity-40">Team Communication</p>
            </div>

            <div className="relative group">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted group-focus-within:text-blue-500 transition-colors" />
              <input
                placeholder="Search team members..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="w-full h-12 pl-12 pr-4 bg-main border border-main rounded-2xl text-[13px] placeholder:text-muted outline-none focus:border-blue-500/20 transition-all text-main font-medium shadow-inner"
              />
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 px-1">
              <div className="flex-1 flex items-center p-1 bg-main border border-main rounded-xl h-11 shadow-inner">
                {['All', 'Direct', 'Groups'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={cn(
                      'flex-1 h-full text-[10px] font-black uppercase tracking-[0.1em] rounded-lg transition-all',
                      activeTab === tab ? 'bg-blue-500 text-white shadow-[0_4px_15px_rgba(62,118,245,0.4)]' : 'text-muted hover:text-main'
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Project Filter */}
            <div className="pt-2 px-1">
              <div className="flex items-center justify-between mb-3 px-3">
                <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-muted">Project Filter</h4>
              </div>
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setProjectDropdownOpen(!isProjectDropdownOpen)}
                  className="w-full flex items-center justify-between px-4 h-11 bg-main border border-main rounded-xl hover:bg-white/5 transition-all outline-none"
                >
                  <div className="flex items-center gap-3">
                    <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-[12px] font-black text-main truncate max-w-[150px] tracking-tight">{selectedProjectName}</span>
                  </div>
                  <ChevronDown className={cn('w-3.5 h-3.5 text-muted transition-transform', isProjectDropdownOpen && 'rotate-180')} />
                </button>
                {isProjectDropdownOpen && (
                  <div className="absolute top-[52px] left-0 right-0 bg-card border border-main rounded-2xl shadow-theme overflow-hidden z-[60]">
                    <button onClick={() => { setSelectedProjectId('all'); setProjectDropdownOpen(false); }} className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest hover:bg-blue-500/10 text-muted hover:text-blue-500">All Projects</button>
                    <div className="max-h-60 overflow-y-auto custom-scrollbar border-t border-main">
                      {projects.map((p: any) => (
                        <button key={p._id} onClick={() => { setSelectedProjectId(p._id); setProjectDropdownOpen(false); }} className="w-full px-5 py-3 text-left text-[11px] font-black uppercase tracking-widest hover:bg-blue-500/10 text-muted hover:text-blue-500 border-b border-main last:border-0">{p.name}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Chat List */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-5 pb-8 pt-6 space-y-8">
            {/* Search results — team members */}
            {userSearch.trim() !== '' && (
              <div className="mb-4">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-500/60 mb-2 px-2 flex items-center gap-2">
                  <UsersIcon className="w-3 h-3" /> Team Members
                </p>
                {filteredUsers.length > 0 ? filteredUsers.map(u => (
                  <div key={u._id} onClick={(e) => { e.preventDefault(); e.stopPropagation(); startDirectMessage(u._id); }} className="group flex items-center gap-4 px-4 py-3 hover:bg-blue-500/5 rounded-2xl cursor-pointer transition-all border border-transparent hover:border-blue-500/10">

                    <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 bg-[#0d0e12]">
                      <img src={u.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${u.firstName}`} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-black text-white truncate leading-none mb-1">{u.firstName} {u.lastName}</p>
                      <p className="text-[10px] text-gray-700 font-bold truncate">{u.email}</p>
                    </div>
                    <Plus className="w-4 h-4 text-gray-700 group-hover:text-blue-500 transition-transform group-hover:rotate-90 duration-300" />
                  </div>
                )) : (
                  <p className="text-[10px] text-gray-700 px-4 font-bold italic opacity-50">No members found.</p>
                )}
              </div>
            )}

            {/* Direct Chats */}
            <ChatSection title="Direct Messages" canAdd={false}>
              <div className="space-y-1">
                {filteredChats.filter(c => c?.type === 'DIRECT').map(chat => (
                  <ChatListItem
                    key={chat._id}
                    chat={chat}
                    isSelected={selectedChat?._id === chat._id}
                    isMuted={mutedChatIds.includes(chat._id)}
                    onClick={() => selectChat(chat)}
                    toggleMute={() => toggleMute(chat._id)}
                    getChatName={getChatName}
                    getChatAvatar={getChatAvatar}
                    onDeleteChat={() => setConfirmDeleteChat(chat._id)}
                    user={user}
                    onlineStatuses={onlineStatuses}
                  />
                ))}
                {filteredChats.filter(c => c.type === 'DIRECT').length === 0 && !userSearch.trim() && (
                  <p className="text-[10px] text-gray-700 px-5 py-3 font-bold italic opacity-50">Search a team member to start chatting</p>
                )}
              </div>
            </ChatSection>

            {/* Group Chats */}
            <ChatSection title="Groups" canAdd={canModify} onClickAdd={() => setCreateModalOpen(true)}>
              <div className="space-y-1">
                {filteredChats.filter(c => c.type === 'GROUP').map(chat => (
                  <ChatListItem
                    key={chat._id}
                    chat={chat}
                    isSelected={selectedChat?._id === chat._id}
                    isMuted={mutedChatIds.includes(chat._id)}
                    onClick={() => selectChat(chat)}
                    toggleMute={() => toggleMute(chat._id)}
                    getChatName={getChatName}
                    getChatAvatar={getChatAvatar}
                    onDeleteChat={() => setConfirmDeleteChat(chat._id)}
                    user={user}
                    onlineStatuses={onlineStatuses}
                  />
                ))}
              </div>
            </ChatSection>
          </div>
        </div>

        {/* ─── MAIN CHAT AREA ────────────────────────────────── */}
        <div className={cn(
          'flex-1 flex flex-col bg-main relative',
          !selectedChat && 'hidden md:flex items-center justify-center bg-card shadow-inner'
        )}>
          {selectedChat ? (
            <>
              {/* Header */}
              <div className="h-[76px] border-b border-main flex items-center justify-between px-4 md:px-8 bg-card shrink-0 z-20 shadow-sm gap-2">
                <div className="flex items-center gap-2 md:gap-4 min-w-0">
                  <button onClick={() => selectChat(null)} className="md:hidden p-2 -ml-2 text-muted hover:text-accent transition-colors"><ChevronLeft className="w-6 h-6" /></button>

                  
                  {/* Stable Identity Section */}
                  <div className="flex items-center gap-3 md:gap-4 min-w-0 h-[50px]">
                    <div className="relative w-10 h-10 md:w-11 md:h-11 shrink-0">

                       <div className={cn(
                         "absolute inset-0 rounded-xl overflow-hidden border border-main shadow-sm transition-all duration-300",
                         !selectedChat ? "opacity-0 scale-95" : "opacity-100 scale-100"
                       )}>
                         <img src={getChatAvatar(selectedChat)} alt="" className="w-full h-full object-cover" />
                       </div>
                       {!selectedChat && (
                         <div className="absolute inset-0 rounded-xl bg-zinc-200/30 dark:bg-zinc-800/30 animate-pulse border border-main" />
                       )}
                    </div>

                    <div className="flex flex-col justify-center h-full">
                      {(isSwitching || !selectedChat) ? (
                        <div className="space-y-1.5 translate-y-[-1px]">
                          <div className="h-4 w-32 bg-zinc-200/30 dark:bg-zinc-800/30 rounded-md animate-pulse" />
                          <div className="h-2.5 w-20 bg-zinc-200/30 dark:bg-zinc-800/30 rounded-md animate-pulse" />
                        </div>
                      ) : (
                        <div className={cn(
                          "transition-all duration-300",
                          isSwitching ? "opacity-0 -translate-x-2 blur-sm" : "opacity-100 translate-x-0 blur-0"
                        )}>
                          <h2 className="text-[16px] font-black text-main flex items-center gap-2 whitespace-nowrap">
                            {getChatName(selectedChat)}
                            {selectedChat?.type === 'GROUP' && (
                              <span className="text-[9px] text-zinc-500 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-md font-bold">
                                {selectedChat?.members?.length || 0} members
                              </span>
                            )}
                          </h2>
                          <div className="h-4 mt-0.5">
                            {typingUsers.length > 0 ? (
                              <p className="text-[10px] text-blue-500 font-bold flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                                {selectedChat?.type === 'GROUP' ? `${typingUsers.join(', ')} typing...` : 'Typing...'}
                              </p>
                            ) : (
                              <div className="text-[10px] text-muted font-bold flex items-center gap-2">
                                {selectedChat?.type === 'GROUP' ? (
                                  <span className="opacity-60 flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-zinc-400" /> Active Group</span>
                                ) : (
                                  (() => {
                                    const other = selectedChat.members?.find((m: any) => (m._id || m) !== user?._id);
                                    const presence = onlineStatuses[other?._id || other];
                                    return (
                                      <span className="flex items-center gap-1.5">
                                        <span className={cn(
                                          "w-1.5 h-1.5 rounded-full",
                                          presence?.isOnline ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-zinc-400"
                                        )} />
                                        {presence?.isOnline ? 'Online Now' : 'Offline'}
                                      </span>
                                    );
                                  })()
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
                  <button
                    onClick={() =>
                      selectedChat?._id &&
                      window.dispatchEvent(
                        new CustomEvent('infino:start-call', {
                          detail: { chatId: selectedChat._id, mode: 'audio' }
                        })
                      )
                    }
                    className="flex items-center justify-center gap-2 w-11 md:w-auto md:min-w-[110px] h-[40px] bg-secondary hover:bg-white/5 border border-main rounded-xl text-[11px] font-black uppercase text-main transition-all active:scale-95 shadow-sm"
                    title="Voice Call"
                  >
                    <Phone className="w-[18px] h-[18px] text-emerald-500" />
                    <span className="hidden md:inline">Voice</span>
                  </button>
                  <button
                    onClick={() =>
                      selectedChat?._id &&
                      window.dispatchEvent(
                        new CustomEvent('infino:start-call', {
                          detail: { chatId: selectedChat._id, mode: 'video' }
                        })
                      )
                    }
                    className="flex items-center justify-center gap-2 w-11 md:w-auto md:min-w-[110px] h-[40px] bg-secondary hover:bg-white/5 border border-main rounded-xl text-[11px] font-black uppercase text-main transition-all active:scale-95 shadow-sm"
                    title="Video Call"
                  >
                    <Video className="w-[18px] h-[18px] text-blue-500" />
                    <span className="hidden md:inline">Video</span>
                  </button>
                  {selectedChat?.type === 'GROUP' && (
                    <button 
                      onClick={() => setShowGroupInfo(!showGroupInfo)} 
                      className="flex items-center justify-center gap-2 w-11 md:w-auto md:min-w-[90px] h-[40px] bg-secondary hover:bg-white/5 border border-main rounded-xl text-[11px] font-black uppercase text-main transition-all active:scale-95 shadow-sm"
                      title="Group Info"
                    >
                      <UsersIcon className="w-[18px] h-[18px] text-blue-500" />
                      <span className="hidden md:inline">Info</span>
                    </button>
                  )}
                  <button 
                    onClick={() => setCreateModalOpen(true)} 
                    className="hidden sm:flex items-center gap-2 px-5 h-[40px] bg-blue-500 hover:bg-blue-600 border border-transparent rounded-xl text-[10px] font-black uppercase text-white transition-all active:scale-95 shadow-md shadow-blue-500/20"
                  >
                    <Plus className="w-4 h-4 text-white" />
                    New
                  </button>
                </div>
              </div>

              {shouldShowJoinNowBanner && (
                <div className="mx-8 mt-3 px-5 py-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between">
                  <p className="text-[11px] font-black uppercase tracking-[0.15em] text-emerald-400">
                    Ongoing {ongoingCallForSelectedChat.mode || 'video'} call
                  </p>
                  <button
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('infino:join-call', {
                          detail: {
                            chatId: selectedChat._id,
                            callId: ongoingCallForSelectedChat.callId,
                            mode: ongoingCallForSelectedChat.mode
                          }
                        })
                      )
                    }
                    className="px-4 h-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black uppercase tracking-widest"
                  >
                    Join now
                  </button>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="mx-8 mt-3 px-5 py-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-4 h-4 text-red-400" />
                    <span className="text-[12px] text-red-400 font-bold">{error}</span>
                  </div>
                  <button onClick={() => setError(null)} className="text-red-400 hover:text-white"><X className="w-4 h-4" /></button>
                </div>
              )}

              <div className="flex flex-1 overflow-hidden">
                {/* Messages Area */}
                <div className="flex-1 flex flex-col overflow-hidden">
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-6 flex flex-col-reverse relative bg-main">
                    <div ref={messagesEndRef} />
                    {isSwitching && (
                      <div className="absolute inset-0 bg-main/80 backdrop-blur-md z-10 flex items-center justify-center">
                        <div className="flex flex-col items-center gap-4">
                           <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
                           <p className="text-[10px] text-blue-500/80 font-black uppercase tracking-[0.2em] animate-pulse">Establishing Connection...</p>
                        </div>
                      </div>
                    )}
                    {messages.map((m) => {
                      const isMe = String(m.senderId) === String(user?._id);
                      const isDirectChat = selectedChat?.type === 'DIRECT';
                      const canDeleteMessage = isDirectChat ? isMe : (isMe || canManageGroup);
                      const canEditMessage = isMe;
                      const sender = isMe ? user : orgUsers.find(u => String(u._id) === String(m.senderId));
                      const avatarSrc = resolveAvatar(sender?.avatarUrl, m.senderName);

                      let replyContext: any = null;
                      const replyId = typeof m.replyTo === 'object' ? m.replyTo?._id : m.replyTo;
                      const localOriginal = replyId ? messages.find(msg => String(msg._id) === String(replyId) || String(msg.tempId) === String(replyId)) : null;
                      
                      if (localOriginal) {
                        replyContext = { senderName: localOriginal.senderName, message: localOriginal.message, encrypted: localOriginal.encrypted, _decrypted: localOriginal._decrypted, messageId: replyId };
                      } else if (m.replyToContext) {
                        replyContext = { ...m.replyToContext, messageId: replyId };
                      } else if (typeof m.replyTo === 'object') {
                        replyContext = { senderName: m.replyTo.senderName, message: m.replyTo.message, messageId: replyId };
                      }

                      return (
                        <div key={m._id || m.tempId} id={`msg-${m._id || m.tempId}`} className={cn(
                          'flex gap-4 transition-all duration-300 w-full',
                          m.senderId === 'SYSTEM' ? 'justify-center max-w-full my-1' : isMe ? 'ml-auto flex-row-reverse max-w-[80%]' : 'mr-auto max-w-[80%]'
                        )}>
                          {m.senderId !== 'SYSTEM' && (
                            <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-main bg-card shadow-sm">
                              <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className={cn('flex flex-col gap-1.5', m.senderId === 'SYSTEM' ? 'items-center w-full' : isMe ? 'items-end' : 'items-start')}>
                            {m.senderId !== 'SYSTEM' && (
                              <div className={cn('flex items-center gap-3 px-1', isMe ? 'flex-row-reverse' : '')}>
                                <p className="text-[12px] font-bold text-main">{m.senderName}</p>
                                <div className="flex items-center gap-1.5 font-bold text-muted">
                                  <span className="text-[9px]">
                                    {m.createdAt ? (() => {
                                      try {
                                        return new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                      } catch (e) {
                                        return '--:--';
                                      }
                                    })() : '--:--'}
                                  </span>
                                  {isMe && (
                                    <span className="flex items-center">
                                      {m.status === 'pending' && <span className="w-1 h-1 rounded-full bg-blue-500 animate-pulse" title="Sending..." />}
                                      {m.status === 'sent' && <span title="Sent"><Check className="w-3 h-3 text-blue-400" /></span>}
                                      {m.status === 'error' && <span title="Failed to send"><AlertCircle className="w-3 h-3 text-red-500" /></span>}
                                    </span>
                                  )}
                                </div>
                                {m.isEdited && <span className="text-[8px] text-muted italic">(edited)</span>}
                              </div>
                            )}

                            {/* Reply reference */}
                            {replyContext && (
                              <button
                                onClick={() => scrollToMessage(replyContext.messageId || m.replyTo?._id || m.replyTo)}
                                className={cn(
                                  "px-4 py-2 border-l-2 text-left rounded-lg text-[11px] max-w-xs truncate transition-all active:scale-95 cursor-pointer hover:opacity-80",
                                  isMe ? "bg-white/10 border-white/40 text-white/70" : "bg-blue-500/5 border-blue-500/40 text-muted"
                                )}
                              >
                                <div className="flex flex-col gap-0.5">
                                  <span className={cn("text-[10px] font-bold leading-tight opacity-70", isMe ? "text-blue-200" : "text-blue-600")}>
                                    {replyContext.senderName || 'User'}
                                  </span>
                                  <div className="text-[11px] leading-relaxed opacity-90 truncate max-w-[200px]">
                                    {(() => {
                                      const msg = replyContext.message;
                                      if (!msg) return 'Message';
                                      if (replyContext.encrypted && replyContext._decrypted === false) return 'Message';
                                      // Check if it looks like encrypted base64 text
                                      if (msg.length > 20 && !msg.includes(' ') && /^[A-Za-z0-9+/=]+$/.test(msg.substring(0, 30))) return 'Message';
                                      return stripHtml(msg);
                                    })()}
                                  </div>
                                </div>
                              </button>
                            )}

                            {/* Message bubble */}
                            <div className="relative group/msg max-w-full">
                              <div className={cn(
                                'relative transition-all shadow-sm border',
                                m.isDeleted ? 'bg-secondary/50 border-main italic text-muted opacity-60 px-5 py-3 rounded-[20px] text-[14px] font-medium leading-[1.7]' :
                                  m.senderId === 'SYSTEM' ? 
                                    (m.type === 'CALL' ? 'bg-card border-main shadow-sm py-2 px-4 rounded-xl' : 'bg-secondary/30 border-main shadow-none py-2 px-6 rounded-full text-[11px] font-black uppercase tracking-[0.15em] text-muted opacity-80') :
                                    (isMe ? 
                                      cn('bg-blue-600 text-white border-blue-500 shadow-blue-500/20 rounded-[20px] text-[14px] font-medium leading-[1.7]', m.type === 'TEXT' ? 'px-5 py-3' : 'p-1.5 overflow-hidden') : 
                                      cn('bg-card border-main text-main rounded-[20px] text-[14px] font-medium leading-[1.7]', m.type === 'TEXT' ? 'px-5 py-3' : 'p-1.5 overflow-hidden')
                                    )
                              )}>
                                {m.isDeleted ? (
                                  <span className="flex items-center gap-2 opacity-60 text-[12px]"><Trash2 className="w-3.5 h-3.5" /> Message deleted by its author</span>
                                ) : (
                                  <>
                                    {/* Media content */}
                                    {m.mediaUrl && (m.type === 'IMAGE' || m.type === 'GIF') && (
                                      <ChatMedia url={m.mediaUrl} type={m.type} className="max-w-full md:max-w-[400px] rounded-xl mb-3 border border-main" />
                                    )}
                                    {m.mediaUrl && m.type === 'VIDEO' && (
                                      <ChatMedia url={m.mediaUrl} type={m.type} className="max-w-full md:max-w-[400px] rounded-xl mb-3" />
                                    )}
                                    {m.mediaUrl && m.type === 'FILE' && (
                                      <a href={m.mediaUrl.startsWith('/') ? `${import.meta.env.VITE_API_URL}${m.mediaUrl}` : m.mediaUrl} target="_blank" rel="noopener noreferrer" className={cn("flex items-center gap-2 font-bold underline mb-2 break-all", isMe ? "text-blue-100" : "text-blue-500")}>
                                        <FileText className="w-4 h-4" /> {m.fileName || (m.encrypted && !m._decrypted ? '...' : m.message)}
                                      </a>
                                    )}
                                    {m.senderId === 'SYSTEM' && m.type === 'TEXT' && (
                                      <div className="text-[11px] font-black uppercase tracking-[0.15em] text-muted opacity-80 flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500/40" />
                                        {m.message}
                                      </div>
                                    )}
                                    {m.type === 'TEXT' && (
                                      <div
                                        className={cn(
                                          "break-words rich-text-content",
                                          isMe ? "[&_s]:text-white/80 [&_h1]:text-white [&_h2]:text-white" : "[&_s]:text-zinc-500 [&_h1]:text-main [&_h2]:text-main"
                                        )}
                                        dangerouslySetInnerHTML={{
                                          __html: (m.encrypted && !m._decrypted)
                                            ? '<span class="opacity-50 italic text-[12px]">...</span>'
                                            : m.message
                                        }}
                                      />
                                    )}
                                    {m.type === 'CALL' && (
                                      <div className="flex items-center gap-3">
                                        <div className={cn(
                                          "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                                          m.callData?.status === 'missed' ? "bg-red-500/10 text-red-500" : "bg-emerald-500/10 text-emerald-500"
                                        )}>
                                          {m.callData?.type === 'video' ? <Video className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
                                        </div>
                                        <div className="flex flex-col">
                                          <p className={cn(
                                            "text-[13px] font-black tracking-tight",
                                            m.callData?.status === 'missed' ? "text-red-500" : "text-emerald-500"
                                          )}>
                                            {m.callData?.status === 'missed' ? 'Missed Call' : 'Call Started'}
                                          </p>
                                          <p className="text-[10px] text-muted font-bold opacity-80">
                                            {m.message}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                    {m.type !== 'TEXT' && m.type !== 'CALL' && !!getMediaCaption(m) && (
                                      <p className="text-[12px] leading-relaxed whitespace-pre-wrap break-words mt-1">
                                        {getMediaCaption(m)}
                                      </p>
                                    )}

                                    <div className={cn(
                                      'absolute top-0 flex items-center gap-0.5 p-1 bg-card border border-main rounded-xl shadow-theme opacity-0 group-hover/msg:opacity-100 transition-all -translate-y-1/2 z-10',
                                      isMe ? 'right-full mr-3' : 'left-full ml-3'
                                    )}>
                                      {m.mediaUrl && (
                                        <button
                                          onClick={() => handleDownload(m.mediaUrl.startsWith('/') ? `${import.meta.env.VITE_API_URL}${m.mediaUrl}` : m.mediaUrl, m.fileName || 'file')}
                                          className="p-2 text-muted hover:text-blue-500 hover:bg-white/5 rounded-lg transition-all"
                                          title="Download"
                                        >
                                          <Download className="w-4 h-4" />
                                        </button>
                                      )}
                                      {m.senderId !== 'SYSTEM' && (
                                        <>
                                          <button
                                            onClick={() => {
                                              setReplyTo(m);
                                              editor?.commands.focus();
                                            }}
                                            className="p-2 text-muted hover:text-blue-500 hover:bg-white/5 rounded-lg transition-all"
                                            title="Reply"
                                          >
                                            <Reply className="w-4 h-4" />
                                          </button>
                                          <button
                                            onClick={() => {
                                              navigator.clipboard.writeText(stripHtml(m.message));
                                              addToast({ title: 'Success', message: 'Message copied to clipboard', type: 'success' });
                                            }}
                                            className="p-2 text-muted hover:text-blue-500 hover:bg-white/5 rounded-lg transition-all"
                                            title="Copy"
                                          >
                                            <Copy className="w-4 h-4" />
                                          </button>
                                        </>
                                      )}
                                      {canEditMessage && m.type === 'TEXT' && <button onClick={() => setEditingMsg(m)} className="p-2 text-muted hover:text-amber-500 hover:bg-white/5 rounded-lg transition-all" title="Edit"><Edit2 className="w-4 h-4" /></button>}
                                      {canDeleteMessage && (
                                        <button onClick={() => setConfirmDelete(m._id)} className="p-2 text-muted hover:text-red-500 hover:bg-white/5 rounded-lg transition-all" title="Delete">
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Seen Indicator */}
                            {isMe && m.readBy?.length > 0 && (
                              <div className="flex items-center gap-1 mt-0.5 justify-end w-full pr-1">
                                {m.readBy.slice(0, 3).map((readerId: string) => {
                                  const reader = orgUsers.find(u => u._id === readerId);
                                  return reader ? (
                                    <img key={readerId} src={resolveAvatar(reader.avatarUrl, reader.firstName)} className="w-3.5 h-3.5 rounded-full border border-main" title={`Seen by ${reader.firstName}`} alt="" />
                                  ) : null;
                                })}
                                {selectedChat?.type === 'DIRECT' && m.readBy?.length > 0 && (
                                  <span className="text-[9px] text-muted font-bold ml-1 flex items-center gap-0.5"><CheckCheck className="w-3 h-3 text-blue-500" /> Read</span>
                                )}
                              </div>
                            )}

                          </div>
                        </div>
                      );
                    })}

                    {typingUsers.length > 0 && (
                      <div className="flex items-center gap-3 pl-14 py-3">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <p className="text-[11px] font-bold text-blue-500">{typingUsers.join(', ')} typing...</p>
                      </div>
                    )}

                    {loading && messages.length === 0 && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#0d0e12]/60 z-10 backdrop-blur-sm">
                        <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                      </div>
                    )}
                  </div>

                  {/* Input Area */}
                  <div className="p-6 bg-main shrink-0 border-t border-main">
                    <div className="bg-card rounded-2xl border border-main shadow-theme relative">
                      {/* Mention popup */}
                      {showMentionUI !== 'NONE' && (
                        <div className="absolute bottom-full left-4 mb-3 w-72 bg-card border border-blue-500/30 rounded-xl shadow-theme overflow-hidden p-1.5 z-[70] animate-in zoom-in-95 duration-200">
                          <div className="flex items-center justify-between p-2 pb-1.5 mb-1.5 border-b border-main/50">
                            <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.2em]">{showMentionUI === 'USER' ? 'Tag Team Member' : 'Link Resource'}</p>
                            <button onClick={() => { setShowMentionUI('NONE'); setMentionSearch(''); }} className="text-muted hover:text-main"><X className="w-3.5 h-3.5" /></button>
                          </div>
                          <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-0.5">
                            {(() => {
                              const list = selectedChat?.type === 'GROUP' ? selectedChat.members : orgUsers;
                              const filtered = list.filter((m: any) => {
                                const u = typeof m === 'object' ? m : orgUsers.find(ou => ou._id === m);
                                if (!u || u._id === user?._id) return false;
                                if (!mentionSearch) return true;
                                return `${u.firstName} ${u.lastName}`.toLowerCase().includes(mentionSearch);
                              });

                              if (filtered.length === 0) return <p className="p-3 text-[11px] text-muted text-center font-bold italic">No matching members found</p>;

                              return filtered.slice(0, 8).map((m: any) => {
                                const u = typeof m === 'object' ? m : orgUsers.find(ou => ou._id === m);
                                return (
                                  <div key={u._id} onClick={() => {
                                    const currentContent = editor?.getText() || '';
                                    const lastAtIndex = currentContent.lastIndexOf('@');
                                    // Replace the partial typing with full name
                                    editor?.chain().focus().deleteRange({ from: lastAtIndex + 1, to: editor.state.selection.from }).insertContent(`<strong>${u.firstName}</strong> `).run();
                                    setShowMentionUI('NONE');
                                    setMentionSearch('');
                                  }} className="flex items-center gap-3 p-2 hover:bg-blue-500/10 rounded-lg cursor-pointer transition-all border border-transparent hover:border-blue-500/10 group">
                                    <div className="w-8 h-8 rounded-lg overflow-hidden border border-main">
                                      <img src={resolveAvatar(u.avatarUrl, u.firstName)} className="w-full h-full object-cover" alt="" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[12px] font-black text-main truncate group-hover:text-blue-500 transition-colors uppercase tracking-tight">{u.firstName} {u.lastName}</p>
                                      <p className="text-[9px] text-muted font-bold truncate opacity-60">@{u.firstName.toLowerCase()}</p>
                                    </div>
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        </div>
                      )}

                      {/* Reply/Edit banner */}
                      {(replyTo || editingMsg) && (
                        <div className="mx-3 mt-3 p-3 bg-blue-500/5 border border-blue-500/10 rounded-xl flex items-center justify-between animate-in slide-in-from-bottom-2 duration-300">
                          <div className="flex items-center gap-3">
                            <div className={cn('w-1 h-8 rounded-full', editingMsg ? 'bg-amber-500' : 'bg-blue-500')} />
                            <div>
                              <p className={cn('text-[10px] font-black uppercase tracking-widest mb-0.5', editingMsg ? 'text-amber-500' : 'text-blue-500')}>
                                {editingMsg ? 'Editing' : replyTo.senderName}
                              </p>
                              <p className="text-[11px] text-muted truncate max-w-md">{(editingMsg || replyTo).message ? stripHtml((editingMsg || replyTo).message).substring(0, 80) : '...'}</p>
                            </div>
                          </div>
                          <button onClick={() => { setReplyTo(null); setEditingMsg(null); setInputText(''); }} className="p-1.5 text-muted hover:text-main transition-colors"><X className="w-4 h-4" /></button>
                        </div>
                      )}

                      {/* Rich Text Toolbar */}
                      <div className="flex items-center gap-1.5 px-4 pt-3 border-b border-main/30 pb-2">
                        <button
                          onClick={() => editor?.chain().focus().toggleBold().run()}
                          className={cn("p-1.5 rounded-lg transition-all", editor?.isActive('bold') ? "bg-blue-500 text-white shadow-lg" : "text-muted hover:text-main hover:bg-white/5")}
                          title="Bold"
                        >
                          <Baseline className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => editor?.chain().focus().toggleStrike().run()}
                          className={cn("p-1.5 rounded-lg transition-all", editor?.isActive('strike') ? "bg-blue-500 text-white shadow-lg" : "text-muted hover:text-main hover:bg-white/5")}
                          title="Strikethrough"
                        >
                          <Strikethrough className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                          className={cn("p-1.5 rounded-lg transition-all", editor?.isActive('heading', { level: 1 }) ? "bg-blue-500 text-white shadow-lg" : "text-muted hover:text-main hover:bg-white/5")}
                          title="Heading Large"
                        >
                          <Heading1 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                          className={cn("p-1.5 rounded-lg transition-all", editor?.isActive('heading', { level: 2 }) ? "bg-blue-500 text-white shadow-lg" : "text-muted hover:text-main hover:bg-white/5")}
                          title="Heading Medium"
                        >
                          <Heading2 className="w-3.5 h-3.5" />
                        </button>
                        <div className="w-[1px] h-4 bg-main/50 mx-1" />

                        <div className="relative" ref={colorPickerRef}>
                          <button
                            onClick={() => setShowColorPicker(!showColorPicker)}
                            className={cn(
                              "p-1.5 rounded-lg transition-all",
                              showColorPicker ? "bg-blue-500 text-white shadow-lg" : "text-muted hover:text-main hover:bg-white/5"
                            )}
                            title="Text & Highlight Colors"
                          >
                            <Palette className="w-3.5 h-3.5" />
                          </button>

                          {showColorPicker && (
                            <div className="absolute bottom-full left-0 mb-3 w-56 bg-card border border-main rounded-2xl shadow-2xl p-4 z-[80] animate-in fade-in slide-in-from-bottom-2 duration-200">
                              <div className="flex bg-main rounded-xl p-1 mb-4 gap-1">
                                <button
                                  onClick={() => setColorMode('text')}
                                  className={cn("flex-1 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all", colorMode === 'text' ? "bg-card text-blue-500 shadow-sm" : "text-muted hover:text-main")}
                                >
                                  Text
                                </button>
                                <button
                                  onClick={() => setColorMode('highlight')}
                                  className={cn("flex-1 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all", colorMode === 'highlight' ? "bg-card text-blue-500 shadow-sm" : "text-muted hover:text-main")}
                                >
                                  Highlight
                                </button>
                              </div>

                              <div className="grid grid-cols-4 gap-2">
                                {highlightColors.map((c) => (
                                  <button
                                    key={c.name}
                                    onClick={() => applyColor(c.color)}
                                    className="w-full h-8 rounded-lg border border-main transition-transform hover:scale-110 active:scale-90"
                                    style={{ backgroundColor: c.color }}
                                    title={c.name}
                                  />
                                ))}
                              </div>

                              <button
                                onClick={() => {
                                  if (colorMode === 'text') editor?.chain().focus().unsetColor().run();
                                  else editor?.chain().focus().unsetHighlight().run();
                                  setShowColorPicker(false);
                                }}
                                className="w-full mt-4 py-2 bg-main rounded-xl text-[10px] font-black uppercase text-muted hover:text-red-500 transition-colors"
                              >
                                Reset {colorMode}
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="w-[1px] h-4 bg-main/50 mx-1" />

                        <div className="relative" ref={emojiRef}>
                          <button
                            onClick={() => setShowEmoji(!showEmoji)}
                            className={cn(
                              "p-1.5 rounded-lg transition-all transform active:scale-90",
                              showEmoji ? "bg-amber-500 text-white shadow-lg shadow-amber-500/40 scale-110 -rotate-6" : "text-muted hover:text-main hover:bg-white/5"
                            )}
                            title="Emojis"
                          >
                            <Smile className="w-4 h-4" />
                          </button>
                          {showEmoji && (
                            <div className="absolute bottom-full left-0 mb-4 z-[99999] animate-in fade-in slide-in-from-bottom-2 zoom-in-95 duration-300">
                              <div className="bg-card border border-main rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8)] glassmorphism ring-1 ring-white/5">
                                <EmojiPicker
                                  onEmojiClick={onEmojiClick}
                                  theme={EmojiTheme.DARK}
                                  lazyLoadEmojis={true}
                                  searchPlaceHolder="Search emojis"
                                  width={300}
                                  height={380}
                                  emojiStyle={EmojiStyle.NATIVE}
                                  previewConfig={{ showPreview: false }}
                                  skinTonesDisabled={false}
                                  searchDisabled={false}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {pendingImages.length > 0 && (
                        <div className="px-4 pt-3">
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-[10px] text-muted font-black uppercase tracking-widest">
                              {pendingImages.length} image{pendingImages.length > 1 ? 's' : ''} selected
                            </p>
                          </div>
                          <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar">
                            {pendingImages.map((img) => (
                              <div key={img.id} className="relative shrink-0">
                                <img src={img.previewUrl} alt={img.file.name} className="w-16 h-16 rounded-lg object-cover border border-main" />
                                <button
                                  onClick={() => removePendingImage(img.id)}
                                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow-[0_0_0_2px_white] dark:shadow-[0_0_0_2px_#0d0e12]"
                                  title="Remove image"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <EditorContent editor={editor} />
                      <div className="px-4 pb-4 flex items-center justify-between">
                        <div className="flex items-center gap-0.5">
                          <div className="relative">
                            <button className="p-2.5 text-muted hover:text-blue-500 rounded-lg transition-all"><ImageIcon className="w-5 h-5" /></button>
                            <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer" accept="image/*,image/gif" onChange={e => handleFileUpload(e, 'IMAGE')} />
                          </div>
                          <div className="relative">
                            <button className="p-2.5 text-muted hover:text-blue-500 rounded-lg transition-all"><Video className="w-5 h-5" /></button>
                            <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept="video/*" onChange={e => handleFileUpload(e, 'VIDEO')} />
                          </div>
                          <div className="relative">
                            <button className="p-2.5 text-muted hover:text-blue-500 rounded-lg transition-all"><Paperclip className="w-5 h-5" /></button>
                            <input type="file" className="absolute inset-0 opacity-0 cursor-pointer" accept=".pdf,.doc,.docx,.txt" onChange={e => handleFileUpload(e, 'FILE')} />
                          </div>
                          {selectedChat?.type === 'GROUP' && (
                            <button onClick={() => {
                              editor?.chain().focus().insertContent('@').run();
                              setShowMentionUI('USER');
                            }} className="p-2.5 text-muted hover:text-blue-500 rounded-lg transition-all"><AtSign className="w-5 h-5" /></button>
                          )}
                        </div>
                        <button onClick={handleSend} disabled={(!inputText.trim() && pendingImages.length === 0) || isSendingMedia} className="p-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl transition-all active:scale-95 disabled:opacity-30 shadow-lg shadow-blue-500/20">
                          <Send className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ─── GROUP INFO PANEL ───────────────────────── */}
                {showGroupInfo && selectedChat?.type === 'GROUP' && (
                  <GroupInfoPanel
                    chat={selectedChat}
                    user={user}
                    orgUsers={orgUsers}
                    orgId={orgId}
                    isAdmin={canManageGroup}
                    isOrgAdmin={isOrgAdmin}
                    onClose={() => setShowGroupInfo(false)}
                    onExitGroup={async () => { if (!selectedChat) return; await exitGroup(selectedChat._id); setSelectedChat(null); setShowGroupInfo(false); }}
                    onDeleteGroup={async () => { if (!selectedChat) return; await deleteGroup(selectedChat._id); setSelectedChat(null); setShowGroupInfo(false); }}
                    onRemoveMember={(targetId: string) => setConfirmRemoveMember(targetId)}
                    onTransferAdmin={(targetId: string) => setConfirmTransferAdmin(targetId)}
                    onAddMembers={async (memberIds: string[]) => { if (!selectedChat) return; await addGroupMembers(selectedChat._id, memberIds); }}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="text-center space-y-10 px-8">
              <div className="w-24 h-24 bg-blue-500/10 rounded-3xl flex items-center justify-center text-blue-500 mx-auto shadow-2xl">
                <MessagesSquare className="w-12 h-12" />
              </div>
              <div className="space-y-4">
                <h3 className="text-3xl font-black uppercase tracking-[0.3em] text-white">Messages</h3>
                <p className="text-[11px] text-gray-700 max-w-sm mx-auto font-bold leading-loose">
                  Search for a team member to start a direct conversation, or create a group chat.
                </p>
              </div>
              {canModify && (
                <button onClick={() => setCreateModalOpen(true)} className="h-14 px-12 bg-[#3e76f5] hover:bg-blue-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] shadow-lg transition-all flex items-center gap-3 mx-auto">
                  <Plus className="w-4 h-4" /> New Group
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      <CreateChatModal
        isOpen={isCreateModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(chat) => {
          setSelectedChat(chat);
          fetchChats();
        }}
      />

      {/* Confirm delete message modal */}
      {confirmDelete && (
        <ConfirmModal
          title="Delete Message"
          message="This message will be replaced with 'Message deleted' for everyone."
          onConfirm={() => handleDeleteMsg(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {/* Confirm delete conversation modal */}
      {confirmDeleteChat && (
        <ConfirmModal
          title="Delete Conversation"
          message="This conversation will be removed from your chat list. The other person will still have their copy."
          onConfirm={() => handleDeleteConversation(confirmDeleteChat)}
          onCancel={() => setConfirmDeleteChat(null)}
        />
      )}

      {/* Confirm remove member modal */}
      {confirmRemoveMember && (
        <ConfirmModal
          title="Remove Member"
          message={`Are you sure you want to remove ${(selectedChat?.members || []).find((m: any) => String(m._id || m) === String(confirmRemoveMember))?.firstName || 'this member'
            } from the group? They will lose access to all messages immediately.`}
          onConfirm={async () => {
            if (selectedChat && confirmRemoveMember) {
              await removeGroupMember(selectedChat._id, confirmRemoveMember);
              setConfirmRemoveMember(null);
            }
          }}
          onCancel={() => setConfirmRemoveMember(null)}
        />
      )}

      {/* Confirm transfer admin modal */}
      {confirmTransferAdmin && (
        <ConfirmModal
          title="Transfer Ownership"
          message={`Are you sure you want to transfer group ownership to ${(selectedChat?.members || []).find((m: any) => String(m._id || m) === String(confirmTransferAdmin))?.firstName || 'this member'
            }? You will lose admin privileges and they will gain full control over the group.`}
          onConfirm={async () => {
            if (selectedChat && confirmTransferAdmin) {
              await transferAdmin(selectedChat._id, confirmTransferAdmin);
              setConfirmTransferAdmin(null);
            }
          }}
          onCancel={() => setConfirmTransferAdmin(null)}
        />
      )}
    </div>
  );
}

// ─── Sub-components ─────────────────────────────────────────

function ChatSection({ title, children, canAdd, onClickAdd }: any) {
  return (
    <div className="group">
      <div className="flex items-center justify-between mb-4 px-5">
        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-700 group-hover:text-blue-500/60 transition-colors">{title}</h4>
        {canAdd && <Plus className="w-5 h-5 text-blue-500 hover:text-white hover:bg-blue-500 p-0.5 rounded-lg cursor-pointer transition-all active:scale-90 hover:shadow-lg shadow-blue-500/40" onClick={onClickAdd} />}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function ChatListItem({ chat, isSelected, isMuted, onClick, toggleMute, getChatName, getChatAvatar, onDeleteChat, user, onlineStatuses }: any) {
  const [showCtx, setShowCtx] = useState(false);
  if (!chat) return null;
  const name = getChatName(chat);
  const avatar = getChatAvatar(chat);
  const time = chat.lastMessageAt || chat.updatedAt;

  const isDirect = chat.type === 'DIRECT';
  const otherMemberId = isDirect ? chat.members?.find((m: any) => (m._id || m) !== user?._id)?._id : null;
  const isOnline = isDirect && otherMemberId ? onlineStatuses[otherMemberId]?.isOnline : false;

  return (
    <div
      onClick={onClick}
      onContextMenu={(e) => { e.preventDefault(); setShowCtx(true); }}
      className={cn(
        'group px-4 py-3 rounded-2xl flex items-center gap-4 cursor-pointer transition-all border border-transparent mb-0.5 relative',
        isSelected ? 'bg-blue-500/5 border-blue-500/20 shadow-sm' : 'hover:bg-white/5 opacity-80 hover:opacity-100'
      )}
    >
      <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-main shadow-sm relative">
        <img src={avatar} alt="" className="w-full h-full object-cover" />
        {isDirect && (
          <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-card flex items-center justify-center border-2 border-card">
            <div className={cn('w-1.5 h-1.5 rounded-full', isOnline ? 'bg-emerald-500' : 'bg-muted')} />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-1">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-[13px] font-black text-main truncate leading-none">{name}</h3>
            {isMuted && <BellOff className="w-3 h-3 text-muted shrink-0" />}
            {chat.unreadCount > 0 && (
              <div className="flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-blue-500 text-[9px] font-black text-white px-1.5 shadow-[0_0_12px_rgba(59,130,246,0.4)] animate-in zoom-in-50 duration-300">
                {chat.unreadCount > 10 ? '10+' : chat.unreadCount}
              </div>
            )}
          </div>
          <span className="text-[9px] font-bold text-muted shrink-0">{time ? new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <p className="text-[11px] text-muted font-medium truncate flex-1 leading-relaxed">
            {chat.type === 'GROUP' && <span className="text-blue-500/50 text-[9px] mr-1.5 font-black uppercase tracking-widest">{chat.members?.length || 0}m</span>}
            {chat.lastMessage ? (() => {
              // NEVER show encrypted text to users — robust detection
              const hasEncryptionMarkers = chat.lastMessageIv || chat.lastMessageEncryptedKeys || chat.lastMessageEncrypted || chat.encrypted;
              const looksEncrypted = chat.lastMessage.length > 20 && !chat.lastMessage.includes(' ') && /^[A-Za-z0-9+/=]+$/.test(chat.lastMessage.substring(0, 40));
              
              if (chat._previewDecrypted) {
                // Already decrypted — safe to show
                return stripHtml(chat.lastMessage);
              }
              if (hasEncryptionMarkers || looksEncrypted) {
                // Still encrypted — show safe placeholder
                return <span className="opacity-50 italic">New message</span>;
              }
              // Plain text message
              return stripHtml(chat.lastMessage);
            })() : 'No messages yet'}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {chat.lastMessageSenderId === user?._id && chat.lastMessage && !chat.unreadCount && (
              <div className="flex items-center">
                {chat.lastMessageReadBy?.length > 1 ? (
                  <CheckCheck className="w-3.5 h-3.5 text-blue-500" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-muted opacity-50" />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Context menu */}
      {showCtx && (
        <div className="absolute right-2 top-full z-50 bg-card border border-main rounded-xl shadow-theme p-1 min-w-[160px]" onClick={e => e.stopPropagation()} onMouseLeave={() => setShowCtx(false)}>
          <button onClick={(e) => { e.stopPropagation(); onDeleteChat(); setShowCtx(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-bold text-red-500 hover:bg-red-500/10 rounded-lg transition-all border-b border-main/50">
            <Trash2 className="w-3.5 h-3.5" /> Delete Chat
          </button>
          <button onClick={(e) => { e.stopPropagation(); toggleMute(); setShowCtx(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-[11px] font-bold text-main hover:bg-blue-500/10 rounded-lg transition-all">
            <BellOff className="w-3.5 h-3.5 text-blue-500" /> {isMuted ? 'Unmute Notifications' : 'Mute Notifications'}
          </button>
        </div>
      )}
    </div>
  );
}

function ConfirmModal({ title, message, onConfirm, onCancel }: { title: string; message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-[2px]">
      <div className="w-[400px] bg-card border border-main rounded-2xl p-8 shadow-theme animate-in zoom-in-95 duration-200">
        <h3 className="text-[16px] font-black text-main mb-3">{title}</h3>
        <p className="text-[13px] text-muted mb-8 leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-4">
          <button onClick={onCancel} className="px-6 py-2.5 text-[12px] font-bold text-muted hover:text-main transition-colors">Cancel</button>
          <button onClick={onConfirm} className="px-6 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl text-[12px] font-bold transition-all active:scale-95 shadow-lg shadow-red-500/20">Confirm</button>
        </div>
      </div>
    </div>
  );
}

function GroupInfoPanel({ chat, user, orgUsers, orgId, isAdmin, isOrgAdmin, onClose, onExitGroup, onDeleteGroup, onRemoveMember, onTransferAdmin, onAddMembers }: any) {
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);

  const currentMemberIds = (chat.members || []).map((m: any) => m._id || m);
  const availableToAdd = orgUsers.filter((u: any) => !currentMemberIds.includes(u._id));
  const filteredAdd = availableToAdd.filter((u: any) =>
    `${u.firstName} ${u.lastName}`.toLowerCase().includes(addSearch.toLowerCase())
  );

  const handleAddSelected = async () => {
    if (selectedToAdd.length > 0) {
      await onAddMembers(selectedToAdd);
      setSelectedToAdd([]);
      setShowAddMembers(false);
    }
  };

  return (
    <div className="w-[320px] border-l border-main bg-card flex flex-col shrink-0 overflow-hidden shadow-2xl transition-all">
      <div className="px-6 py-5 border-b border-main flex items-center justify-between">
        <h3 className="text-[14px] font-black text-main uppercase tracking-wider">Group Info</h3>
        <button onClick={onClose} className="p-2 text-muted hover:text-main rounded-lg transition-all"><X className="w-5 h-5" /></button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6">
        {/* Group name */}
        <div className="text-center py-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-main mx-auto mb-3">
            <img src={resolveAvatar(chat?.avatarUrl, chat?.name)} alt="" className="w-full h-full object-cover" />
          </div>
          <h4 className="text-[16px] font-black text-main">{chat?.name}</h4>
          <p className="text-[11px] text-muted mt-1 font-bold uppercase tracking-widest">{chat?.members?.length || 0} members</p>
        </div>

        {/* Members */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted opacity-50">Members</p>
            {isAdmin && (
              <button
                onClick={() => setShowAddMembers(!showAddMembers)}
                className={cn(
                  "p-1.5 rounded-lg transition-all",
                  showAddMembers ? "bg-blue-500 text-white shadow-lg shadow-blue-500/20" : "text-blue-500 hover:bg-blue-500/10"
                )}
              >
                <UserPlus className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Add members UI */}
          {showAddMembers && (
            <div className="mb-4 p-3 bg-main rounded-xl border border-main space-y-3 shadow-inner">
              <input
                placeholder="Search team..."
                value={addSearch}
                onChange={e => setAddSearch(e.target.value)}
                className="w-full px-3 py-2 bg-card border border-main rounded-lg text-[12px] text-main outline-none placeholder:text-muted"
              />
              <div className="max-h-40 overflow-y-auto space-y-1 custom-scrollbar">
                {filteredAdd.map((u: any) => (
                  <div
                    key={u._id}
                    onClick={() => setSelectedToAdd(prev => prev.includes(u._id) ? prev.filter(id => id !== u._id) : [...prev, u._id])}
                    className={cn('flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all', selectedToAdd.includes(u._id) ? 'bg-blue-500/10' : 'hover:bg-card')}
                  >
                    <div className={cn('w-4 h-4 rounded border flex items-center justify-center transition-colors', selectedToAdd.includes(u._id) ? 'bg-blue-500 border-blue-500' : 'border-main bg-card')}>
                      {selectedToAdd.includes(u._id) && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <span className="text-[12px] font-bold text-main">{u.firstName} {u.lastName}</span>
                  </div>
                ))}
              </div>
              {selectedToAdd.length > 0 && (
                <button onClick={handleAddSelected} className="w-full py-2 bg-blue-500 text-white rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:bg-blue-600 shadow-lg shadow-blue-500/20 active:scale-95">
                  Confirm {selectedToAdd.length} Selection
                </button>
              )}
            </div>
          )}

          {/* Member list */}
          <div className="space-y-1">
            {(chat?.members || []).map((m: any) => {
              const member = typeof m === 'object' ? m : (orgUsers || []).find((u: any) => u._id === m);
              if (!member) return null;
              const memberId = member._id || m;
              const isSelf = String(memberId) === String(user?._id);
              const isGroupOwner = String(chat?.admin) === String(memberId);

              // Resolve if THIS member in the loop is an Org Admin
              const memberMembership = (member.memberships || []).find((ms: any) => String(ms.organizationId) === String(orgId));
              const memberIsOrgAdmin = memberMembership?.role === 'ADMIN' || member.role === 'ADMIN';

              return (
                <div key={memberId} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-all group">
                  <div className="w-9 h-9 rounded-lg overflow-hidden border border-main bg-card shrink-0 shadow-sm">
                    <img
                      src={resolveAvatar(member.avatarUrl, member.firstName)}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-black text-main truncate flex items-center gap-2">
                      {member.firstName} {member.lastName}
                      {isSelf && <span className="text-[8px] text-muted">(You)</span>}
                    </p>
                    {isGroupOwner && (
                      <span className="text-[9px] text-blue-500 font-bold flex items-center gap-1 mt-0.5"><Shield className="w-3 h-3" /> Owner</span>
                    )}
                    {memberIsOrgAdmin && !isGroupOwner && (
                      <span className="text-[9px] text-muted font-bold flex items-center gap-1 mt-0.5"><Shield className="w-3 h-3" /> Admin</span>
                    )}
                  </div>
                  {isAdmin && !isSelf && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      {!isGroupOwner && (
                        <button onClick={() => onTransferAdmin(memberId)} className="p-1.5 text-muted hover:text-blue-500 rounded-md transition-colors" title="Make Owner"><Shield className="w-3.5 h-3.5" /></button>
                      )}
                      {/* logic: 
                          - Current Owner CANNOT remove Org Admin.
                          - Org Admin CAN remove anyone EXCEPT if they are current owner (must transfer first).
                      */}
                      {isOrgAdmin ? (
                        !isGroupOwner && <button onClick={() => onRemoveMember(memberId)} className="p-1.5 text-muted hover:text-red-500 rounded-md transition-colors" title="Remove"><UserMinus className="w-3.5 h-3.5" /></button>
                      ) : (
                        !memberIsOrgAdmin && <button onClick={() => onRemoveMember(memberId)} className="p-1.5 text-muted hover:text-red-500 rounded-md transition-colors" title="Remove"><UserMinus className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-5 border-t border-main space-y-2 bg-main/50">
        <button onClick={onExitGroup} className="w-full flex items-center justify-center gap-2 py-3 bg-red-500/5 hover:bg-red-500/10 text-red-500 border border-red-500/10 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95">
          <LogOut className="w-4 h-4" /> Exit Group
        </button>
        {isAdmin && chat.members?.length <= 1 && (
          <button onClick={onDeleteGroup} className="w-full flex items-center justify-center gap-2 py-3 bg-red-500/10 hover:bg-red-500 text-white rounded-xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95">
            <Trash2 className="w-4 h-4" /> Delete Group
          </button>
        )}
      </div>
    </div>
  );
}
