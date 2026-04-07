import { z } from 'zod'
import { allPosts, createPost, freezePost, hardDeletePost, likePost, restorePost } from './post.validation'

export type ICreatePostDto = z.infer<typeof createPost.body>
export type ILikePostQueryInputDto = z.infer<typeof likePost.query>
export type IGetAllPostsDto = z.infer<typeof allPosts.query>
export type IFreezePostBodyInputsDto = z.infer<typeof freezePost.params>
export type IRestorePostBodyInputDto = z.infer<typeof restorePost.params>
export type IHardDeletePostBodyInputDto = z.infer<typeof hardDeletePost.params>
export type IGetCPostByIdInputDto = IHardDeletePostBodyInputDto