import { Server, Socket } from 'socket.io';
import * as mediasoup from 'mediasoup';
import { getOrCreateRouter, createWebRtcTransport } from './mediasoup';

const transports = new Map<string, mediasoup.types.WebRtcTransport>();
const producers = new Map<string, mediasoup.types.Producer>();
const consumers = new Map<string, mediasoup.types.Consumer>();

// Premium Go-lang style async error wrapper to replace try-catch
type AsyncResult<T> = [Error | null, T | null];
const safeAsync = async <T>(promise: Promise<T>): Promise<AsyncResult<T>> => {
  return promise
    .then(data => [null, data] as [null, T])
    .catch(err => [err instanceof Error ? err : new Error(String(err)), null] as [Error, null]);
};

export const handleMediasoupEvents = (socket: Socket, io: Server, currentUserId: () => string | null) => {
  socket.on('sfu:getRouterRtpCapabilities', async ({ callId }, callback) => {
    const [err, router] = await safeAsync(getOrCreateRouter(callId));
    if (err || !router) return callback({ error: err?.message || 'Router not found' });
    callback({ rtpCapabilities: router.rtpCapabilities });
  });

  socket.on('sfu:createWebRtcTransport', async ({ callId }, callback) => {
    const [errRouter, router] = await safeAsync(getOrCreateRouter(callId));
    if (errRouter || !router) return callback({ error: errRouter?.message || 'Router failure' });

    const [errTransport, transport] = await safeAsync(createWebRtcTransport(router));
    if (errTransport || !transport) return callback({ error: errTransport?.message || 'Transport failure' });

    transports.set(transport.id, transport);

    transport.on('dtlsstatechange', (dtlsState) => {
      if (dtlsState === 'closed') transport.close();
    });

    transport.on('@close', () => {
      transports.delete(transport.id);
    });

    callback({
      params: {
        id: transport.id,
        iceParameters: transport.iceParameters,
        iceCandidates: transport.iceCandidates,
        dtlsParameters: transport.dtlsParameters,
      },
    });
  });

  socket.on('sfu:connectWebRtcTransport', async ({ transportId, dtlsParameters }, callback) => {
    const transport = transports.get(transportId);
    if (!transport) return callback({ error: `Transport ${transportId} not found` });

    const [err] = await safeAsync(transport.connect({ dtlsParameters }));
    if (err) return callback({ error: err.message });

    callback({ success: true });
  });

  socket.on('sfu:produce', async ({ transportId, kind, rtpParameters, callId }, callback) => {
    const transport = transports.get(transportId);
    if (!transport) return callback({ error: `Transport ${transportId} not found` });

    const userId = currentUserId();
    const [err, producer] = await safeAsync(transport.produce({ kind, rtpParameters, appData: { userId, callId } }));
    if (err || !producer) return callback({ error: err?.message || 'Producer failure' });

    producers.set(producer.id, producer);

    producer.on('transportclose', () => {
      producer.close();
      producers.delete(producer.id);
    });

    socket.to(`call:${callId}`).emit('sfu:newProducer', {
      producerId: producer.id,
      producerUserId: userId,
      kind,
    });

    callback({ id: producer.id });
  });

  socket.on('sfu:consume', async ({ transportId, producerId, rtpCapabilities, callId }, callback) => {
    const [errRouter, router] = await safeAsync(getOrCreateRouter(callId));
    if (errRouter || !router) return callback({ error: errRouter?.message || 'Router failure' });

    const transport = transports.get(transportId);
    if (!transport) return callback({ error: `Transport ${transportId} not found` });

    if (!router.canConsume({ producerId, rtpCapabilities })) {
      return callback({ error: 'Cannot consume' });
    }

    const [errConsumer, consumer] = await safeAsync(transport.consume({
      producerId,
      rtpCapabilities,
      paused: true,
    }));

    if (errConsumer || !consumer) return callback({ error: errConsumer?.message || 'Consumer failure' });

    consumers.set(consumer.id, consumer);

    consumer.on('transportclose', () => consumers.delete(consumer.id));
    consumer.on('producerclose', () => {
      socket.emit('sfu:consumerClosed', { consumerId: consumer.id });
      consumers.delete(consumer.id);
    });

    callback({
      params: {
        id: consumer.id,
        producerId,
        kind: consumer.kind,
        rtpParameters: consumer.rtpParameters,
      },
    });
  });

  socket.on('sfu:resume', async ({ consumerId }, callback) => {
    const consumer = consumers.get(consumerId);
    if (!consumer) return callback({ error: 'Consumer not found' });

    const [err] = await safeAsync(consumer.resume());
    if (err) return callback({ error: err.message });

    callback({ success: true });
  });
};
