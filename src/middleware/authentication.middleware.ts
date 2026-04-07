import type { NextFunction ,Request,Response} from "express"
import { BadRequestException, forBiddenRequestException, notFoundRequestException } from "../utils/response/error.response";
import { decodeToken, tokenEnum } from "../utils/security/token.security";
import { DecodedToken } from "request.express";
import { Role, UserModel } from "../DB/models/user.model";
import { UserRepository } from "../DB/DBRepository";
import {  Types } from "mongoose";


const userModel= new UserRepository(UserModel);

export const checkBlocked = () => {
    return async (req: Request, res: Response, next: NextFunction) => {
    const targetUserId = req.params.userId as unknown as Types.ObjectId
    const currentUserId = req.user?._id  as unknown as Types.ObjectId

    if (!currentUserId || !targetUserId) {
        throw new notFoundRequestException("User not found");
        }
        

    const [currentUser, targetUser] = await Promise.all([
        userModel.findOne({
        filter: { _id: currentUserId },
        options: { projection: { blockedUsers: 1 } }
        }),
        userModel.findOne({
        filter: { _id: targetUserId },
        options: { projection: { blockedUsers: 1 } }
        }),
    ]);

    if (!currentUser || !targetUser) {
        throw new notFoundRequestException("User not found");
    }

    if (
        currentUser.blockedUsers?.includes(targetUserId) ||
        targetUser.blockedUsers?.includes(currentUserId)
    ) {
        throw new forBiddenRequestException("You cannot interact with this user");
    }

    next();
    };
};


export const authentication = (tokenType:tokenEnum = tokenEnum.access) => {
    return async(req:Request ,res:Response ,next:NextFunction) => {
        
        if (!req.headers.authorization) {
            throw new BadRequestException("validation Error", {
                key:'headers' ,
                issues:[{path :'authorization',message:'missing authorization'}]
            })
        }
        const { decoded, user } = await decodeToken({
            authorization: req.headers.authorization,
            tokenType 
        })

        
        req.user = user;
      //  console.log(typeof req.user._id);
        
        req.decoded = decoded as DecodedToken
        // console.log({typeDecoded:typeof req.decoded?._id});
            next()
    }
    
}


export const authorization = (
    accessRoles: Role[] = [],
    tokenType: tokenEnum = tokenEnum.access) => {
    return async(req:Request ,res:Response ,next:NextFunction) => {
        
        if (!req.headers.authorization) {
            throw new BadRequestException("validation Error", {
                key:'headers' ,
                issues:[{path :'authorization',message:'missing authorization'}]
            })
        }
        const { decoded, user } = await decodeToken({
            authorization: req.headers.authorization,
            tokenType
        })
        if (!accessRoles .includes(user.role)) {
            throw new forBiddenRequestException('not authorized account ')
        }
    
        
        req.user = user;
        //console.log(typeof req.user._id);
        
        req.decoded = decoded as DecodedToken
         //console.log({typeDecoded:typeof req.decoded?._id});
        next()
    }
    
}
