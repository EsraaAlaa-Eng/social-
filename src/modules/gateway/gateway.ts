import {Server as HttpServer} from 'node:http'
import { Server } from "socket.io";
import { decodeToken, tokenEnum } from "../../utils/security/token.security";
import { IAuthSocket } from './gateway.interface';
import { ChatGateway } from '../chat';
import { BadRequestException } from '../../utils/response/error.response';


export const connectedSockets = new Map<string, string[]>();
let io: undefined |Server = undefined
export const initializeIo = (httpServer: HttpServer) => {
  
  io = new Server(httpServer, {
    cors: {
      origin: '*',
    },
  });
    //middleware
    //listen to http://localhost:3000
  io.use(async (socket: IAuthSocket, next) => {
    try {
      // new BadRequestException('fail in authentication middleware')
      const { user, decoded } = await decodeToken({
        authorization: socket.handshake?.auth.authorization || "",
        tokenType: tokenEnum.access,
      });
      const userTabs = connectedSockets.get(user._id.toString()) || []
      userTabs.push(socket.id)
      connectedSockets.set(user._id.toString(), userTabs);
      socket.credentials = { user, decoded };
      // console.log(socket.handshake?.auth.authorization);

      next();
    } catch (error: any) {
      next(error);
    }
  });
    //disconnect 
    function disConnection(socket:IAuthSocket) {
        return socket.on("disconnect", () => {
      
      const userId = socket.credentials?.user._id?.toString() as string
      let remainingTabs = connectedSockets.get(userId)?.filter((tab:string) => {
        return  tab !== socket.id
      })
      if (remainingTabs?.length) {
        connectedSockets.set(userId ,remainingTabs)
      } else {
        connectedSockets.delete(userId)
        getIo().emit('offline_user',userId)
      }
    //  console.log(` logout from :: ${socket.id}`);
    //  console.log({ after_Disconnect: connectedSockets });
    });
    }
  //listen to http://localhost:3000
  
  const chatGateway:ChatGateway = new ChatGateway()
  io.on("connection", (socket: IAuthSocket) => {
    //   console.log({connectedSockets});
    chatGateway.register(socket,getIo())

  //  console.log(`PUBLIC ::`, socket.credentials?.user._id?.toString())
   //  console.log({ connectedSockets });
    //  console.log(connectedSockets.get(socket.credentials?.user._id?.toString() as string));
  
 disConnection(socket)
  });


}
export const getIo = (): Server=> {
  if (!io) {
    throw new BadRequestException('fail to stablish server socket io')
  }
  return io
}