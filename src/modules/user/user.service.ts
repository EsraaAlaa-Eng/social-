import { Request, Response } from "express";
import { Types, UpdateQuery } from "mongoose";
import { DecodedToken } from "request.express";
import {
  ChatRepository,
  CommentRepository,
  FriendRequestRepository,
  PostRepository,
  UserRepository,
} from "../../DB/DBRepository";
import {
  ChatModel,
  CommentModel,
  FriendRequestModel,
  HdUserDocument,
  IUser,
  PostModel,
  Role,
  status,
  UserModel,
} from "../../DB/models";
import {
  createPreSignUploadUrl,
  DeleteFiles,
  deleteListFolderByPrefix,
  uploadFiles,
} from "../../utils/multer/s3.config";
import { s3Event } from "../../utils/multer/s3.event";
import {
  BadRequestException,
  conflictRequestException,
  forBiddenRequestException,
  notFoundRequestException,
} from "../../utils/response/error.response";

import {
  getLoginCredentials,
  logoutEnum,
  revokeToken,
} from "../../utils/security/token.security";
import {
  IBlockUserInputDto,
  IFreezeAccountBodyInputsDto,
  IHardDeleteAccountBodyInputsDto,
  ILogoutBodyInputsDto,
  IRestoreAccountBodyInputsDto,
} from "./user.dto";
import { storageEnum } from "../../utils/multer/cloud.multer";
import { IUserResponse } from "./user.entities";
import { successResponse } from "../../utils/response/success.response";
import { emailEvent } from "../../utils/email/email.event";

class UserService {
  private friendRequestModel = new FriendRequestRepository(FriendRequestModel);

  private userModel = new UserRepository(UserModel);
    private chatModel = new ChatRepository(ChatModel);

  private postModel = new PostRepository(PostModel);
  private commentModel = new CommentRepository(CommentModel);

  constructor() {}

  sendFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<Response> => {
    const { userId } = req.params as unknown as { userId: Types.ObjectId };

    const checkFriendRequestExist = await this.friendRequestModel.findOne({
      filter: {
        createdBy: { $in: [req.user?._id, userId] },
        sendTo: { $in: [req.user?._id, userId] },
      },
    });
    if (checkFriendRequestExist) {
      throw new conflictRequestException("friend request is already exist");
    }
    const user = await this.userModel.findOne({
      filter: { _id: userId },
    });
    if (!user) {
      throw new notFoundRequestException("invalid recipient");
    }
    const [friendRequest] =
      (await this.friendRequestModel.create({
        data: [
          {
            createdBy: req.user?._id as Types.ObjectId,
            sendTo: userId,
          },
        ],
      })) || [];
    if (!friendRequest) {
      throw new BadRequestException("some thing went wrong");
    }
    return successResponse({
      res,
      data: {
        user: req.user,
        decoded: req.decoded?.iat,
      },
    });
  };
  acceptFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<Response> => {
    const { requestId } = req.params as unknown as {
      requestId: Types.ObjectId;
    };
    const friendRequest = await this.friendRequestModel.findOneAndUpdate({
      filter: {
        _id: requestId,
        sendTo: req.user?._id,
        acceptedAt: { $exists: false },
      },
      update: {
        acceptedAt: new Date(),
      },
    });
    console.log({
      requestId,
      currentUser: req.user?._id,
    });
    if (!friendRequest) {
      throw new notFoundRequestException("Fail to find matching result");
    }
    await Promise.all([
      await this.userModel.updateOne({
        filter: { _id: friendRequest.createdBy },
        update: {
          $addToSet: { friends: friendRequest.sendTo },
        },
      }),
      await this.userModel.updateOne({
        filter: { _id: friendRequest.sendTo },
        update: {
          $addToSet: { friends: friendRequest.createdBy },
        },
      }),
    ]);

    return res.json({ message: "Done" });
  };
  rejectFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<Response> => {
    const { userId } = req.params as unknown as { userId: Types.ObjectId };

    const friendRequest = await this.friendRequestModel.findOne({
      filter: {
        $or: [
          { createdBy: req.user?._id, sendTo: userId },
          { createdBy: userId, sendTo: req.user?._id },
        ],
        status: status.pending,
      },
    });

    if (!friendRequest) {
      throw new notFoundRequestException("No pending friend request found");
    }

    friendRequest.status = status.rejected;
    await friendRequest.save();

    //send email  (userId, `${req.user.firstName} rejected your friend request`);
    //${req.user.firstName}
    return successResponse({
      res,
      message: "Friend request rejected successfully 🚫",
      data: {
        friendRequest,
      },
    });
  };


  profile = async (req: Request, res: Response): Promise<Response> => {
    const user = await this.userModel.findById({
      id: req.user?._id as Types.ObjectId,
      options: {
        populate: [
          {
            path: "friends",
            select: "userName profilePicture firstName lastName",
          },
        ],
      },
    });
    if (!user) {
      throw new BadRequestException("User not found");
    }
    const groups= await this.chatModel.find({
      filter: {
        participants: { $in: req.user?._id as Types.ObjectId },
        group:{$exists:true}
  }
    }) || {}
    if (!groups) {
          throw new BadRequestException("group not found");

    }

    return successResponse<IUserResponse>({
      res,
      data: {user,groups},
    });
  };

  dashboard = async (req: Request, res: Response): Promise<Response> => {
    const result = Promise.allSettled([
      this.userModel.find({ filter: {} }),
      await this.postModel.find({ filter: {} }),
    ]);

    return successResponse({
      res,
      data: { result },
    });
  };

  changeRole = async (req: Request, res: Response): Promise<Response> => {
    const { userId } = req.params as unknown as { userId: Types.ObjectId };
    const { role }: { role: Role } = req.body;
    const denyRoles: Role[] = [role, Role.superAdmin];
    if (req.user?.role === Role.admin) {
      denyRoles.push(Role.admin);
    }
    const user = await this.userModel.findOneAndUpdate({
      filter: {
        _id: userId as Types.ObjectId,
        role: { $nin: denyRoles },
      },

      update: {
        role,
      },
      options: { new: true },
    });
    if (!user) {
      throw new notFoundRequestException("fail to find matching result");
    }
    const newRole = user.role;

    emailEvent.emit("changeRole", { to: user.email, message: newRole });

    return successResponse({
      res,
    });
  };
  profilePicture = async (req: Request, res: Response): Promise<Response> => {
    const {
      ContentType,
      originalname,
    }: { ContentType: string; originalname: string } = req.body;
    const { url, Key } = await createPreSignUploadUrl({
      ContentType,
      originalname,
      path: `users/${req.decoded?._id}`,
    });
    const user = this.userModel.findByIdAndUpdate({
      id: req.user?._id as Types.ObjectId,
      update: {
        profilePicture: Key,
        temporaryProfilePicture: req.user?.profilePicture,
      },
    });
    if (!user) {
      throw new BadRequestException("fail to update user profile picture");
    }
    s3Event.emit("trackProfileImageUpload", {
      userId: req.user?._id,
      oldKey: req.user?.profilePicture,
      Key,
      expiresIn: Number(process.env.AWS_PRE_SIGN_URL_EXPIRES_IN) * 1000,
    });

    return successResponse({ res, data: { url } });
  };

  profileCoverPictures = async (
    req: Request,
    res: Response
  ): Promise<Response> => {
    const urls = await uploadFiles({
      files: req.files as Express.Multer.File[],
      path: `users/${req.decoded?._id}/cover`,
      storageApproach: storageEnum.disk,
      useLarge: true,
    });
    const user = await this.userModel.findByIdAndUpdate({
      id: req.user?._id as Types.ObjectId,
      update: {
        coverPictures: urls,
      },
    });

    if (!user) {
      throw new BadRequestException(
        "fail to update user profile cover images "
      );
    }
    if (req.user?.coverPictures) {
      await DeleteFiles({ urls: req.user?.coverPictures });
    }
    return successResponse<Partial<IUserResponse>>({ res, data: { user } });
  };

  freezeAccount = async (req: Request, res: Response): Promise<Response> => {
    const { userId } = req.params as IFreezeAccountBodyInputsDto;
    if (userId && req.user?.role !== Role.admin) {
      throw new forBiddenRequestException("not authorized user");
    }
    const user = await this.userModel.updateOne({
      filter: {
        _id: userId || req.user?._id,
        freezedAt: { $exists: false },
      },
      update: {
        freezedAt: new Date(),
        freezedBy: req.user?._id,
        changeCredentialTime: new Date(),
        $unset: {
          restoredAt: 1,
          restoredBy: 1,
        },
      },
    });
    if (!user.matchedCount) {
      throw new notFoundRequestException(
        "user not found or fail to deActive this recourse"
      );
    }

    return successResponse({ res });
  };

  restoreAccount = async (req: Request, res: Response): Promise<Response> => {
    const { userId } = req.params as IRestoreAccountBodyInputsDto;
    if (userId && req.user?.role !== Role.admin) {
      throw new forBiddenRequestException("not authorized user");
    }
    const user = await this.userModel.updateOne({
      filter: {
        _id: userId,
        freezedBy: { $ne: userId },
      },
      update: {
        restoredAt: new Date(),
        restoredBy: req.user?._id,
        $unset: {
          freezedAt: 1,
          freezedBy: 1,
          changeCredentialTime: 1,
        },
      },
    });
    if (!user.matchedCount) {
      throw new notFoundRequestException(" fail to restore this recourse ");
    }

    return successResponse({ res });
  };

  blockUsers = async (req: Request, res: Response): Promise<Response> => {
    const { userId } = req.params as IBlockUserInputDto;
    const currentUser = req.user?._id;
    if (userId === currentUser) {
      throw new BadRequestException("you can not block your self");
    }
    const user = this.userModel.findByIdAndUpdate({
      id: currentUser,
      update: {
        $addToSet: {
          blockedUsers: userId,
        },
      },
    });
    if (!user) {
      throw new notFoundRequestException("User not found");
    }

    return successResponse({ res });
  };
  hardDeleteAccount = async (
    req: Request,
    res: Response
  ): Promise<Response> => {
    const { userId } = req.params as IHardDeleteAccountBodyInputsDto;

    const user = await this.userModel.deleteOne({
      _id: userId,
      freezedAt: { $exists: true },
    });

    if (!user.deletedCount) {
      throw new notFoundRequestException(
        "user not found or already hard deleted"
      );
    }

    await this.postModel.deleteMany({ createdBy: userId });

    await this.commentModel.deleteMany({ createdBy: userId });

    const userPosts = await this.postModel.find({
      filter: { createdBy: userId },
      options: { projection: { _id: 1 } },
    });
    const postIds = userPosts.map((p: any) => p._id);

    if (postIds.length) {
      await this.commentModel.deleteMany({ postId: { $in: postIds } });
    }

    await deleteListFolderByPrefix({ path: `users/${userId}` });

    return successResponse({ res });
  };

  logout = async (req: Request, res: Response): Promise<Response> => {
    const { flag }: ILogoutBodyInputsDto = req.body;
    let statusCode: number = 200;
    let update: UpdateQuery<IUser> = {};
    switch (flag) {
      case logoutEnum.all:
        update.changeCredentialTime = new Date();

        break;

      default:
        await revokeToken({ decoded: req.decoded as DecodedToken });
        statusCode = 201;

        break;
    }
    await this.userModel.updateOne({
      filter: { _id: req.decoded?._id },
      update,
    });
    return successResponse({
      res,
      statusCode,
      data: {
        user: req.user?._id,
        decoded: req.decoded?.iat,
      },
    });
  };

  refreshToken = async (req: Request, res: Response): Promise<Response> => {
    const credentials = await getLoginCredentials(req.user as HdUserDocument);
    await revokeToken({ decoded: req.decoded as DecodedToken });
    return successResponse({ res, data: { credentials } });
  };
}

export default new UserService();
