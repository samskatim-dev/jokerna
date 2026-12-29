import { Schema, MapSchema, type } from '@colyseus/schema';

export class SeatState extends Schema {
  @type('number') seat: number = 0;
  @type('string') name: string = '';
  @type('boolean') isBot: boolean = false;
  @type('boolean') connected: boolean = true;
  @type('string') userId: string = '';
}

export class JokernaRoomState extends Schema {
  @type({ map: SeatState }) seats = new MapSchema<SeatState>();
  @type('string') roomPhase: string = 'lobby';
  @type('string') variantId: string = 'classic';
  @type('number') round: number = 0;
  @type('number') teamScoreA: number = 0;
  @type('number') teamScoreB: number = 0;
  @type('number') deal: number = 0;
  @type('number') kingdom: number = 0;
  @type('string') scoresJson: string = '';
  @type('number') startedAt: number = 0;
}
