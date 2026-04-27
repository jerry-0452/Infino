import { useRef, useCallback, useEffect } from 'react';
import { Device, types } from 'mediasoup-client';
import { getSocket } from '../services/socket';
import { useCallStore } from '../store/callStore';

type Transport = types.Transport;
type Producer = types.Producer;
type Consumer = types.Consumer;

type AsyncResult<T> = [Error | null, T | null];
const safeAsync = async <T>(promise: Promise<T>): Promise<AsyncResult<T>> => {
  return promise
    .then(data => [null, data] as [null, T])
    .catch(err => [err instanceof Error ? err : new Error(String(err)), null] as [Error, null]);
};

export const useMediasoupCall = () => {
  const socket = getSocket();
  const deviceRef = useRef<Device | null>(null);
  
  const sendTransportRef = useRef<Transport | null>(null);
  const recvTransportRef = useRef<Transport | null>(null);
  
  const audioProducerRef = useRef<Producer | null>(null);
  const videoProducerRef = useRef<Producer | null>(null);
  const consumersRef = useRef<Map<string, Consumer>>(new Map());

  const { upsertRemoteStream } = useCallStore();

  const promisifySocket = (event: string, data: any): Promise<any> => {
    return new Promise((resolve, reject) => {
      socket.emit(event, data, (response: any) => {
        if (response?.error) reject(new Error(response.error));
        else resolve(response);
      });
    });
  };

  const joinGroupCall = useCallback(async (callId: string, stream: MediaStream) => {
    // 1. Get Router Capabilities
    const [errCap, data] = await safeAsync(promisifySocket('sfu:getRouterRtpCapabilities', { callId }));
    if (errCap || !data) return console.error('Router cap failed', errCap);

    const device = new Device();
    const [errLoad] = await safeAsync(device.load({ routerRtpCapabilities: data.rtpCapabilities }));
    if (errLoad) return console.error('Device load failed', errLoad);
    deviceRef.current = device;

    // 2. Create Send Transport
    const [errSendParams, sendTransportData] = await safeAsync(promisifySocket('sfu:createWebRtcTransport', { callId }));
    if (errSendParams || !sendTransportData) return console.error('Send transport creation failed', errSendParams);

    const sendTransport = device.createSendTransport(sendTransportData.params);
    sendTransportRef.current = sendTransport;

    sendTransport.on('connect', async ({ dtlsParameters }, callback, errback) => {
      const [err] = await safeAsync(promisifySocket('sfu:connectWebRtcTransport', { transportId: sendTransport.id, dtlsParameters }));
      err ? errback(err) : callback();
    });

    sendTransport.on('produce', async ({ kind, rtpParameters }, callback, errback) => {
      const [err, res] = await safeAsync(promisifySocket('sfu:produce', { transportId: sendTransport.id, kind, rtpParameters, callId }));
      err || !res ? errback(err || new Error('No id returned')) : callback({ id: res.id });
    });

    // 3. Create Recv Transport
    const [errRecvParams, recvTransportData] = await safeAsync(promisifySocket('sfu:createWebRtcTransport', { callId }));
    if (errRecvParams || !recvTransportData) return console.error('Recv transport params failed', errRecvParams);

    const recvTransport = device.createRecvTransport(recvTransportData.params);
    recvTransportRef.current = recvTransport;

    recvTransport.on('connect', async ({ dtlsParameters }, callback, errback) => {
      const [err] = await safeAsync(promisifySocket('sfu:connectWebRtcTransport', { transportId: recvTransport.id, dtlsParameters }));
      err ? errback(err) : callback();
    });

    // 4. Produce local tracks
    const audioTrack = stream.getAudioTracks()[0];
    const videoTrack = stream.getVideoTracks()[0];

    if (audioTrack) {
      const [, audioProducer] = await safeAsync(sendTransport.produce({ track: audioTrack }));
      audioProducerRef.current = audioProducer;
    }
    if (videoTrack) {
      const [, videoProducer] = await safeAsync(sendTransport.produce({ track: videoTrack }));
      videoProducerRef.current = videoProducer;
    }
  }, [socket]);

  const consumeTrack = useCallback(async (callId: string, producerId: string, producerUserId: string) => {
    const device = deviceRef.current;
    const recvTransport = recvTransportRef.current;
    if (!device || !recvTransport) return;

    const [errConsumeData, resData] = await safeAsync(promisifySocket('sfu:consume', {
      transportId: recvTransport.id,
      producerId,
      rtpCapabilities: device.rtpCapabilities,
      callId
    }));
    if (errConsumeData || !resData?.params) return console.error('Consume signaling failed', errConsumeData);

    const [errConsumer, consumerUncast] = await safeAsync(recvTransport.consume({
      id: resData.params.id,
      producerId: resData.params.producerId,
      kind: resData.params.kind,
      rtpParameters: resData.params.rtpParameters,
    }));
    const consumer = consumerUncast as Consumer;
    if (errConsumer || !consumer) return console.error('RecvTransport consume failed', errConsumer);

    consumersRef.current.set(consumer.id, consumer);

    const prevStreams = useCallStore.getState().remoteStreams;
    const userStream = prevStreams[producerUserId] || new MediaStream();
    userStream.addTrack(consumer.track);
    upsertRemoteStream(producerUserId, userStream);

    await safeAsync(promisifySocket('sfu:resume', { consumerId: consumer.id }));
  }, [socket, upsertRemoteStream]);

  useEffect(() => {
    const onNewProducer = ({ producerId, producerUserId, callId }: any) => {
      consumeTrack(callId, producerId, producerUserId);
    };

    socket.on('sfu:newProducer', onNewProducer);
    return () => {
      socket.off('sfu:newProducer', onNewProducer);
    };
  }, [socket, consumeTrack]);

  const leaveCall = useCallback(() => {
    sendTransportRef.current?.close();
    recvTransportRef.current?.close();
    consumersRef.current.clear();
  }, []);

  return {
    joinGroupCall,
    leaveCall
  };
};
