import { type Request, type Response } from "express";
import {
  CommentRepository,
  PostRepository,
  UserRepository,
} from "../../DB/DBRepository";
import {
  CommentModel,
  HdUserDocument,
  likeEnum,
  PostModel,
  postPrivacyEnum,
  Role,
  UserModel,
} from "../../DB/models";
import { successResponse } from "../../utils/response/success.response";
import {
  BadRequestException,
  forBiddenRequestException,
  notFoundRequestException,
} from "../../utils/response/error.response";
import { v4 as uuid } from "uuid";
import {
  DeleteFiles,
  deleteListFolderByPrefix,
  uploadFiles,
} from "../../utils/multer/s3.config";
import mongoose, { Types, UpdateQuery } from "mongoose";
import {
  IGetCPostByIdInputDto,
  IHardDeletePostBodyInputDto,
  ILikePostQueryInputDto,
} from "./post.dto";
import { storageEnum } from "../../utils/multer/cloud.multer";
import { IPostResponse } from "./post.entities";
import { connectedSockets, getIo } from "../gateway";

export function normalizeId(id: string) {
  if (mongoose.Types.ObjectId.isValid(id)) {
    return new mongoose.Types.ObjectId(id);
  }
  return id;
}
export const postAvailability = (req: Request) => {
  return [
    { postPrivacy: postPrivacyEnum.public },
    { postPrivacy: postPrivacyEnum.onlyMe, createdBy: req.user?._id },
    {
      postPrivacy: postPrivacyEnum.friends,
      createdBy: { $in: [...(req.user?.friends || []), req.user?._id] },
    },
    {
      postPrivacy: { $ne: postPrivacyEnum.onlyMe },
      tags: { $in: req.user?._id },
    },
  ];
};

class PostService {
  private postModel = new PostRepository(PostModel);
  private userModel = new UserRepository(UserModel);
  private commentModel = new CommentRepository(CommentModel);

  constructor() {}

  createPost = async (req: Request, res: Response): Promise<Response> => {
    if (
      req.body?.tags?.length &&
      (
        await this.userModel.find({
          filter: { _id: { $in: req.body?.tags } },
        })
      ).length !== req.body.tags.length
    ) {
      throw new notFoundRequestException("some mentioned users are not exist");
    }
    let attachments: string[] = [];
    let assetFolderId: string = uuid();
    if (req.files?.length) {
      attachments = await uploadFiles({
        files: req.files as Express.Multer.File[],
        path: `users/${req.user?._id}/post/${assetFolderId}`,
      });
    }
    const post =
      (await this.postModel.create({
        data: {
          ...req.body,
          attachments,
          assetFolderId,
          createdBy: req.user?._id,
        },
      })) || [];
    if (!post) {
      if (attachments.length) {
        await DeleteFiles({ urls: attachments });
      }
      throw new BadRequestException("fail to create this post");
    }

    return successResponse({ res, statusCode: 201, data: { post } });
  };

  updatePost = async (req: Request, res: Response): Promise<Response> => {
    const { postId } = req.params as unknown as { postId: Types.ObjectId };

    const post = await this.postModel.findOne({
      filter: {
        _id: postId,
        createdBy: req.user?._id,
      },
    });
    if (!post) {
      throw new notFoundRequestException("fail to find matching result");
    }
    if (
      req.body?.tags?.length &&
      (
        await this.userModel.find({
          filter: {
            _id: {
              $in: req.body?.tags,
              $ne: req.user?._id,
            },
          },
        })
      ).length !== req.body.tags.length
    ) {
      throw new notFoundRequestException("some mentioned users are not exist");
    }
    let attachments: string[] = [];
    if (req.files?.length) {
      attachments = await uploadFiles({
        files: req.files as Express.Multer.File[],
        path: `users/${post.createdBy}/post/${post.assetFolderId}`,
        storageApproach: storageEnum.memory,
      });
    }
    const updatedPost = await this.postModel.updateOne({
      filter: { _id: post._id },
      update: [
        {
          $set: {
            content: req.body.content,
            allowComment: req.body.allowComment || post.allowComment,
            postPrivacy: req.body.postPrivacy || post.postPrivacy,
            attachments: {
              $setUnion: [
                {
                  $setDifference: [
                    "$attachments",
                    req.body.removedAttachments || [],
                  ],
                },
                attachments,
              ],
            },
            tags: {
              $setUnion: [
                {
                  $setDifference: [
                    "$tags",
                    (req.body.removedTags || []).map((tag: string) => {
                      return Types.ObjectId.createFromHexString(tag);
                    }),
                  ],
                },
                (req.body.tags || []).map((tag: string) => {
                  return Types.ObjectId.createFromHexString(tag);
                }),
              ],
            },
          },
        },
      ],
    });
    if (!updatedPost.matchedCount) {
      if (attachments.length) {
        await DeleteFiles({ urls: attachments });
      }
      throw new BadRequestException("fail to update this post");
    } else {
      if (req.body.removedAttachments?.length) {
        await DeleteFiles({ urls: req.body.removedAttachments });
      }
    }

    return successResponse<IPostResponse>({
      res,
      statusCode: 201,
      data: { post },
    });
  };

  likePost = async (req: Request, res: Response): Promise<Response> => {
    const { postId } = req.params as { postId: string };
    const { action } = req.query as ILikePostQueryInputDto;

    let update: UpdateQuery<HdUserDocument> = {
      $addToSet: { likes: req.user?._id },
    };

    if (action === likeEnum.unlike) {
      update = { $pull: { likes: req.user?._id } };
    }
    const post = await this.postModel.findOneAndUpdate({
      filter: {
        _id: postId,
        $or: postAvailability(req),
      },
      update,
    });
    if (!post) {
      throw new BadRequestException("invalid postId or not exist  ");
    }
    if (action !== likeEnum.unlike) {
      getIo().to(connectedSockets.get((post.createdBy.toString() ))as string[]).emit('likePost',{postId ,userId:req.user?._id})
    }
    return successResponse({ res });
  };
  allPosts = async (req: Request, res: Response): Promise<Response> => {
    let { page, size } = req.query as unknown as { page: number; size: number };

    const posts = await this.postModel.paginate({
      filter: {
        $or: postAvailability(req),
      },
      options: {
        populate: [
          {
            path: "Comments",
            match: {
              commentId: { $exists: false },
              freezedAt: {
                $exists: false,
              },
            },
            populate: [
              {
                path: "reply",
                match: {
                  commentId: { $exists: true },
                  freezedAt: {
                    $exists: false,
                  },
                },
              },
            ],
          },
        ],
      },
      page,
      size,
    });

    return successResponse<IPostResponse>({ res, data: { post: posts } });
  };
  freezePost = async (req: Request, res: Response): Promise<Response> => {
    const { postId, userId } = req.params as unknown as {
      postId: Types.ObjectId;
      userId: Types.ObjectId;
    };
    if (userId && req.user?.role !== Role.admin) {
      throw new forBiddenRequestException("not authorized user");
    }
    const post = await this.postModel.updateOne({
      filter: {
        _id: postId,

        freezedAt: { $exists: false },
      },
      update: {
        $set: {
          freezedAt: new Date(),
          freezedBy: req.user?._id,
        },
        $unset: {
          restoredAt: 1,
          restoredBy: 1,
        },
      },
    });
    console.log(post.matchedCount);

    if (!post.matchedCount) {
      throw new notFoundRequestException(
        "post not found or fail to deActive this recourse"
      );
    }

    return successResponse({ res });
  };
  getPostById = async (req: Request, res: Response): Promise<Response> => {
    const { postId } = req.params as IGetCPostByIdInputDto;
    const post = await this.postModel.find({
      filter: {
        _id: postId,
      },
    });
    if (!post) {
      throw new notFoundRequestException("post not found ");
    }

    return successResponse({ res, data: { post } });
  };
  restorePost = async (req: Request, res: Response): Promise<Response> => {
    const { postId, userId } = req.params as unknown as {
      postId: Types.ObjectId;
      userId: Types.ObjectId;
    };

    if (userId && req.user?.role !== Role.admin) {
      throw new forBiddenRequestException("not authorized user");
    }

    const post = await this.postModel.updateOne({
      filter: {
        _id: postId,
        freezedAt: { $exists: true },
      },
      update: {
        $set: {
          restoredAt: new Date(),
          restoredBy: req.user?._id,
        },
        $unset: {
          freezedAt: 1,
          freezedBy: 1,
        },
      },
    });

    // console.log(post.matchedCount);

    if (!post.matchedCount) {
      throw new notFoundRequestException("post not found or already restored");
    }

    return successResponse({ res });
  };

  hardDeletePost = async (req: Request, res: Response): Promise<Response> => {
    const { postId } = req.params as IHardDeletePostBodyInputDto;
    const post = await this.postModel.findOne({
      filter: {
        _id: postId,
        freezedAt: { $exists: true },
      },
    });

    if (!post) {
      throw new notFoundRequestException("post not found ");
    }
    const deletePost = await this.postModel.deleteOne({
      filter: {
        _id: postId,
      },
    });
    if (!deletePost.deletedCount) {
      throw new notFoundRequestException("post not found or deleted  ");
    }
    await this.commentModel.deleteMany({ postId });

    await deleteListFolderByPrefix({
      path: `users/${post.createdBy}/post/${post.assetFolderId}`,
    });

    return successResponse({ res });
  };
}

export const postService = new PostService();
