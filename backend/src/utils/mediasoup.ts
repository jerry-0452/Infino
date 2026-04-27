import * as mediasoup from 'mediasoup';

let worker: mediasoup.types.Worker;
// Map callId -> Router
const routers = new Map<string, mediasoup.types.Router>();

export const initMediasoupWorker = async () => {
  worker = await mediasoup.createWorker({
    logLevel: 'warn',
    logTags: ['info', 'ice', 'dtls', 'rtp', 'srtp', 'rtcp'],
    rtcMinPort: 10000,
    rtcMaxPort: 10100,
  });

  worker.on('died', () => {
    console.error('Mediasoup worker died. Exiting in 2 seconds...');
    setTimeout(() => process.exit(1), 2000);
  });
  console.log('[MEDIASOUP] Worker started');
};

export const getOrCreateRouter = async (callId: string): Promise<mediasoup.types.Router> => {
  if (routers.has(callId)) {
    return routers.get(callId)!;
  }
  const router = await worker.createRouter({
    mediaCodecs: [
      {
        kind: 'audio',
        mimeType: 'audio/opus',
        clockRate: 48000,
        channels: 2,
      },
      {
        kind: 'video',
        mimeType: 'video/VP8',
        clockRate: 90000,
        parameters: {
          'x-google-start-bitrate': 1000,
        },
      },
      {
        kind: 'video',
        mimeType: 'video/H264',
        clockRate: 90000,
        parameters: {
          'packetization-mode': 1,
          'profile-level-id': '42e01f',
          'level-asymmetry-allowed': 1,
          'x-google-start-bitrate': 1000,
        },
      },
    ],
  });
  routers.set(callId, router);
  return router;
};

export const closeRouter = (callId: string) => {
  const router = routers.get(callId);
  if (router) {
    router.close();
    routers.delete(callId);
  }
};

export const createWebRtcTransport = async (router: mediasoup.types.Router) => {
  return await router.createWebRtcTransport({
    listenIps: [
      {
        ip: '0.0.0.0',
        announcedIp: process.env.PUBLIC_IP || '127.0.0.1', // IMPORTANT: For production, PUBLIC_IP needs to be the actual server IP
      },
    ],
    enableUdp: true,
    enableTcp: true,
    preferUdp: true,
    initialAvailableOutgoingBitrate: 1000000,
  });
};
