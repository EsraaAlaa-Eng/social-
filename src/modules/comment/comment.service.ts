import { Request, Response } from "express";
import { successResponse } from "../../utils/response/success.response";
import { CommentRepository, PostRepository, UserRepository } from "../../DB/DBRepository";
import { allowCommentsEnum, CommentModel, HdUserDocument, HPostDocument, likeEnum, PostModel, Role, UserModel } from "../../DB/models";
import { BadRequestException, forBiddenRequestException, notFoundRequestException } from "../../utils/response/error.response";
import { DeleteFiles, deleteListFolderByPrefix, uploadFiles } from "../../utils/multer/s3.config";
import { Types, UpdateQuery } from "mongoose";
import { postAvailability } from "../post";
import { IGetCommentByIdInputDto } from "./comment.dto";


class CommentService{
    private userModel = new UserRepository(UserModel)
    private postModel = new PostRepository(PostModel)
    private commentModel = new CommentRepository(CommentModel)

    constructor() { }
    
    createComment = async (req: Request, res: Response): Promise<Response> => {
        const { postId } = req.params as unknown as { postId: Types.ObjectId }
        const post = await this.postModel.findOne({
            filter: {
                _id: postId,
                allowComment: allowCommentsEnum.allow,
                $or:postAvailability(req)
                
            }
        })
        if (!post) {
            throw new notFoundRequestException('fail to find matching result')
        }
        
        if (req.body?.tags?.length &&
            ( await this.userModel.find({
            filter:{_id:{$in:req.body?.tags}}})).length !== req.body.tags.length) {
            throw new notFoundRequestException('some mentioned users are not exist')
        }
        let attachments: string[] = []
        
        if (req.files?.length) {
            attachments = await uploadFiles({
                files: req.files as Express.Multer.File[],
                path: `users/${post.createdBy}/post/${post.assetFolderId}`
            })
        }
        const comment = await this.commentModel.create({
            data: {
                ...req.body,
                attachments,
                postId,
                createdBy :req.user?._id
        }
        }) || []
        if (!comment) {
            if (attachments.length) {
                await DeleteFiles({urls:attachments})
            }  
            throw new BadRequestException('fail to generate this comment')
        }
    

        return successResponse({res  ,statusCode:201  ,data:{comment}})
    }

    replyOnComment = async (req: Request, res: Response): Promise<Response> => {
        const { postId, commentId } = req.params as unknown as {
            postId: Types.ObjectId,
            commentId:Types.ObjectId
        }
        const comment = await this.commentModel.findOne({
            filter: {
                _id: commentId,
                postId
            
            },
            options: {
                populate: [{
                    path: 'postId', match: {
                        allowComment: allowCommentsEnum.allow,
                        $or:postAvailability(req)
                } }]
            }
        })
        if (!comment?.postId) {
            throw new notFoundRequestException('fail to find matching result')
        }
        
        if (req.body?.tags?.length &&
            ( await this.userModel.find({
            filter:{_id:{$in:req.body?.tags}}})).length !== req.body.tags.length) {
            throw new notFoundRequestException('some mentioned users are not exist')
        }
        let attachments: string[] = []
        if (req.files?.length) {
            const post = comment.postId as Partial<HPostDocument>
            attachments = await uploadFiles({
                files: req.files as Express.Multer.File[],
                path: `users/${post.createdBy}/post/${post.assetFolderId}`
            })
        }
        const [reply] = await this.commentModel.create({
            data: {
                ...req.body,
                attachments,
                postId,
                commentId,
                createdBy :req.user?._id
        }
        }) || []
        if (!reply) {
            if (attachments.length) {
                await DeleteFiles({urls:attachments})
            }  
            throw new BadRequestException('fail to generate this comment')
        }
    

        return successResponse({res  ,statusCode:201  ,data:{reply}})
    }

    getCommentById = async (req:Request ,res:Response):Promise<Response> => {
        
        const { postId, Id } = req.params as IGetCommentByIdInputDto
        
        const post = await this.postModel.find({
                filter: {
                    _id:postId
                }
            })
            if (!post) {
                throw new  notFoundRequestException('post not found ')
            }
        const comment = await this.commentModel.find({
            filter: {
                _id:Id
            }
        })
        if (!comment) {
            throw new  notFoundRequestException('comment not found ')
        }


        return successResponse({res , data:{comment}})
    }

      freezeComment = async (req: Request, res: Response): Promise<Response> => {
  const { commentId, userId } = req.params as unknown as {
    commentId: Types.ObjectId;
    userId?: Types.ObjectId;
  };

  if (userId && req.user?.role !== Role.admin) {
    throw new forBiddenRequestException("not authorized user");
  }

  const filter: any = { _id: commentId };

  if (!userId && req.user?.role !== Role.admin) {
    filter.createdBy = req.user?._id;
  }

  const comment = await this.commentModel.findOneAndUpdate({
    filter,
      update: {
          $set: {
                freezedAt: new Date(),
                freezedBy:req.user?._id
          },
        $unset: {
                restoredAt: 1,
                restoredBy:1
     }  },
  });

  if (!comment) {
    throw new notFoundRequestException("comment not found or not authorized");
  }

  return successResponse({ res });
    };
    
    hardDeleteComment = async (req: Request, res: Response): Promise<Response> => {
  const { commentId, userId } = req.params as unknown as {
    commentId: Types.ObjectId;
    userId?: Types.ObjectId;
  };

  if (userId && req.user?.role !== Role.admin) {
    throw new forBiddenRequestException("not authorized user");
  }

  const filter: any = { _id: commentId };

  if (!userId && req.user?.role !== Role.admin) {
    filter.createdBy = req.user?._id;
  }

  const result = await this.commentModel.deleteOne({ filter });

  if (!result.deletedCount) {
    throw new notFoundRequestException("comment not found or already deleted");
  }

  await deleteListFolderByPrefix({
    path: `/users/${userId || req.user?._id}/comments/${commentId}`,
  });

  return successResponse({ res });
    };
    
    
        likeComment = async (req:Request,res:Response):Promise<Response>=>{
    
            const { commentId } = req.params as { commentId: string }
            const { action } = req.query 
    
            let update: UpdateQuery<HdUserDocument> = { $addToSet: { likes: req.user?._id } }
            
            if (action === likeEnum.unlike) {
            update = { $pull: { likes: req.user?._id } }
            }
            const comment = await this.postModel.findOneAndUpdate({
                filter: {
                    _id: commentId,
                    $or: postAvailability(req)
                },
                update
        })
            if (!comment) {
                throw new BadRequestException('invalid commentId or not exist  ')
            }
            return successResponse({res})
        }


    
}
export default new CommentService()