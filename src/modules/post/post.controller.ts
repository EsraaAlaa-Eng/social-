import { Router } from "express";

import {
  authentication,
} from "../../middleware/authentication.middleware";
import { validation } from "../../middleware/validation.middleware";
import {
  cloudFileUpload,
  fileValidation,
} from "../../utils/multer/cloud.multer";
import { postService } from "./post.service";
import * as validators from "./post.validation";
import { commentRouter } from "../comment";

const router = Router();

router.use('/:postId/comment', commentRouter)

router.get('/:postId', authentication(),postService.getPostById)

router.patch('/:postId/restore{/:userId}',
  authentication(),
  validation(validators.restorePost),
  postService.restorePost)
  router.patch('/:postId/freeze{/:userId}',
  authentication()
  , validation(validators.freezePost),
  postService.freezePost)

router.delete('/:postId/hard-delete',
  authentication(),
  validation(validators.hardDeletePost),
  postService.hardDeletePost)


    router.post("/", authentication(),
    cloudFileUpload(
        { validation: fileValidation.image }).array('attachments', 2)
    , validation(validators.createPost),
      postService.createPost);
    
      router.patch('/:postId/update-post', authentication(),
      validation(validators.likePost),cloudFileUpload(
        { validation: fileValidation.image }).array('attachments', 2)
      , postService.updatePost)


    router.patch('/:postId/like', authentication(),
    validation(validators.likePost)
      , postService.likePost)
    
router.get('/', authentication(),validation(validators.allPosts),
  postService.allPosts)




export default router;