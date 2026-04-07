import type { Request, Response } from "express";
import {
    ICreateChatGroupBodyInputsDto,
    IGetChatParamsInputsDto, IGetChatQueryInputsDto,
    IGetChattingGroupParamsInputsDto,
    IJoinRoomDto,
    ISayHiDto,
    ISendGroupMessageDto,
    ISendMessageDto
} from "./chat.dto";
import { successResponse } from "../../utils/response/success.response";
import { ChatRepository, UserRepository } from "../../DB/DBRepository";
import { ChatModel, UserModel } from "../../DB/models";
import { Types } from "mongoose";
import { BadRequestException, notFoundRequestException } from "../../utils/response/error.response";
import { IGetChatResponse } from "./chat.entities";
import { connectedSockets } from "../gateway";
import { deleteFile, uploadFile } from "../../utils/multer/s3.config";
import {v4 as uuid} from'uuid'

export class ChatService {
    private chatModel: ChatRepository = new ChatRepository(ChatModel)
    private userModel: UserRepository = new UserRepository(UserModel)

    constructor() { }
    //REST API
    getChat = async (req: Request, res: Response): Promise<Response> => {
        const { userId } = req.params as IGetChatParamsInputsDto
        const { page, size } = req.query as IGetChatQueryInputsDto
        console.log({ userId });
        const chat = await this.chatModel.findOneChat({
            filter: {
                participants: {
                    $all: [req.user?._id as Types.ObjectId,
                    Types.ObjectId.createFromHexString(userId)
                    ]
                },
                group: { $exists: false }
            }, options: {
                populate: [{ path: 'participants', select: 'firstName lastName gender profilePicture' }]
                ,
            }, page,
            size
        })
        if (!chat) {
            throw new BadRequestException('fail to find matching chat instance')
        }
        

        return successResponse<IGetChatResponse>({ res, data: { chat } })
    };
    
    createChattingGroup = async (req: Request, res: Response): Promise<Response> => {
        
        const { group, participants }: ICreateChatGroupBodyInputsDto = req.body

        const DBparticipants = participants.map((participant: string) => {
            return Types.ObjectId.createFromHexString(participant)
        })
        const users = await this.userModel.find({
            filter: {
                _id: { $in: DBparticipants },
                friends: { $in: req.user?._id as Types.ObjectId }
            }
        })
        if (participants.length != users.length) {
            throw new notFoundRequestException('some or all recipient are not valid')
        }
        let group_image: string | undefined = undefined
        let roomId: string = group.replaceAll(/\s+/g, '_') + '_' + uuid()
        if (req.file) {
            group_image = await uploadFile({
                file: req.file as Express.Multer.File,
                path: `chat/${roomId}`
            })
        }
        DBparticipants.push(req.user?._id as Types.ObjectId)
        const [newGroup] = await this.chatModel.create({
            data: [{
            
                messages: [],
                participants: DBparticipants,
                group,
                roomId,
                createdBy: req.user?._id as Types.ObjectId,
                group_image: group_image as string
            }]
        })
        if (!newGroup) {
            if (group_image) {
                await deleteFile({ Key: group_image })
            }
            throw new BadRequestException('fail to create this group')
        }

        return successResponse<IGetChatResponse>({ res, statusCode: 201, data: { chat: newGroup } })
    };
    getChattingGroup = async (req: Request, res: Response): Promise<Response> => {
        const { page, size } = req.query as IGetChatQueryInputsDto

        const { groupId } = req.params as IGetChattingGroupParamsInputsDto
        // console.log({userId});
        const chat = await this.chatModel.findOneChat({
            filter: {
                _id: Types.ObjectId.createFromHexString(groupId),
                participants: {
                    $in: req.user?._id as Types.ObjectId
                },
                group: { $exists: true }
            }, options: {
                populate: [{ path: 'messages.createdBy', select: 'firstName lastName gender profilePicture' }]
                ,
            }, page,
            size
        })
        if (!chat) {
            throw new BadRequestException('fail to find matching chat instance')
        }
        

        return successResponse<IGetChatResponse>({ res, data: { chat } })
    };
    
    
    //IO
    sayHi = ({ message, socket, callback, io }: ISayHiDto) => {
        try {
            console.log({ message });
            if (callback) {
                callback('hello BE to FE')
            }
        } catch (error) {
            socket.emit("custom_error", error)
        }
    }
    // send ovo message
    sendMessage = async ({ content, sendTo, socket, io }: ISendMessageDto) => {
        try {
            const createdBy = socket.credentials?.user._id as Types.ObjectId
            console.log({ content, sendTo, createdBy });
            const user = await this.userModel.findOne({
                filter: {
                    _id: Types.ObjectId.createFromHexString(sendTo),
                    friends: { $in: createdBy }
                }
            })
            if (!user) {
                throw new notFoundRequestException('invalid recipient friend')
            }
            const chat = await this.chatModel.findOneAndUpdate({
                filter: {
                    participants: {
                        $all: [createdBy as Types.ObjectId,
                        Types.ObjectId.createFromHexString(sendTo)
                        ]
                    },
                    group: { $exists: false }
                },
                update: {
                    $addToSet: { messages: { content, createdBy } }
                }
            })
            if (!chat) {
                const [newChat] = await this.chatModel.create({
                    data: [{
                        createdBy,
                        messages: [{ content, createdBy }],
                        participants: [createdBy, Types.ObjectId.createFromHexString(sendTo)]
                        
                    }]
                }) || []
                if (!newChat) {
                    throw new BadRequestException('fail to create new chat instance ,please try later ')
                };
            }
            console.log(connectedSockets.get(createdBy.toString() as string) as string[]);
            
            io?.to(connectedSockets.get(sendTo) as string[]).emit('newMessage', { content });
            io?.to(connectedSockets.get(createdBy.toString() as string) as string[]).emit('successMessage', { content, from: socket.credentials?.user })

        
        } catch (error) {
            socket.emit("custom_error", error)
        }
    }
    joinRoom = async ({ roomId, socket, io }: IJoinRoomDto) => {
        try {
            const chat = await this.chatModel.findOne({
                filter: {
                    _id: roomId,
                    group: { $exists: true },
                    participants: { $in: socket.credentials?.user._id }
                }
            })
            if (!chat) {
                throw new notFoundRequestException('fail to find matching room ')
            }
            console.log({ 'join': roomId });
            
            socket.join(chat.roomId as string)
        
        } catch (error) {
            socket.emit("custom_error", error)
        }
    }

    sendGroupMessage = async ({ content, groupId, socket, io }: ISendGroupMessageDto) => {
        try {
            const createdBy = socket.credentials?.user._id as Types.ObjectId

            const chat = await this.chatModel.findOneAndUpdate({
                filter: {
                    _id: Types.ObjectId.createFromHexString(groupId),
                    participants: { $in: createdBy as Types.ObjectId },
                    group: { $exists: true }
                },
                update: {
                    $addToSet: { messages: { content, createdBy } }
                }
            })
            if (!chat) {
                throw new BadRequestException('fail to create new chatting room  ,please try later ')

            }
           // console.log(connectedSockets.get(createdBy.toString() as string) as string[])            
            io?.to(connectedSockets.get(createdBy.toString() as string) as string[]
            ).emit('newMessage', { content });

            socket?.to(chat.roomId as string).emit('successMessage', {
                content,
                from: socket.credentials?.user,
                groupId
            })

        
        } catch (error) {
            socket.emit("custom_error", error)
        }
    }
}