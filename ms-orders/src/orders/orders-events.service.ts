import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';

export type OrderEventType = 'ORDEN_CREADA' | 'ORDEN_ACTUALIZADA';

export interface OrderEvent {
  tipo: OrderEventType;
  orderId: string;
  estado: string;
  timestamp: string;
  userId: string;
}

@Injectable()
export class OrdersEventsService {
  private readonly subject = new Subject<OrderEvent>();

  readonly stream$: Observable<OrderEvent> = this.subject.asObservable();

  emit(event: Omit<OrderEvent, 'timestamp'>): void {
    this.subject.next({
      ...event,
      timestamp: new Date().toISOString(),
    });
  }
}
