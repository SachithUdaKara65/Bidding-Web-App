import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuctionBidPlacedEvent, AuctionClosedEvent } from '@procurement/shared-types';

@WebSocketGateway({
  namespace: '/auctions',
  cors: {
    origin: process.env.WEB_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
})
export class AuctionGateway {
  @WebSocketServer()
  server!: Server;

  private roomName(itemId: string): string {
    return `auction:${itemId}`;
  }

  @SubscribeMessage('auction:join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { itemId?: string } | string
  ) {
    const itemId = typeof payload === 'string' ? payload : payload?.itemId;
    if (!itemId) return { joined: false };
    void client.join(this.roomName(itemId));
    return { joined: true, itemId };
  }

  @SubscribeMessage('auction:leave')
  handleLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { itemId?: string } | string
  ) {
    const itemId = typeof payload === 'string' ? payload : payload?.itemId;
    if (!itemId) return { left: false };
    void client.leave(this.roomName(itemId));
    return { left: true, itemId };
  }

  emitBidPlaced(itemId: string, event: AuctionBidPlacedEvent) {
    this.server?.to(this.roomName(itemId)).emit('bid:placed', event);
  }

  emitAuctionClosed(itemId: string, event: AuctionClosedEvent) {
    this.server?.to(this.roomName(itemId)).emit('auction:closed', event);
  }
}
