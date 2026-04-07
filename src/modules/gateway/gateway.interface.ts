import { HdUserDocument } from "../../DB/models";
import { JwtPayload } from "jsonwebtoken";
import {Socket} from 'socket.io'


export interface IAuthSocket extends Socket {
  credentials?: {
    user: Partial<HdUserDocument>;
    decoded: JwtPayload;
  };
}