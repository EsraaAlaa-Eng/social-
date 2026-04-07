import { Router } from 'express'
import { authentication } from '../../middleware/authentication.middleware'
import commentService from './comment.service'
import { cloudFileUpload, fileValidation } from '../../utils/multer/cloud.multer'
import * as validators from './comment.validation'
import { validation } from '../../middleware/validation.middleware'
export const router = Router({mergeParams:true})

router.get('/:Id', authentication(),
  validation(validators.getCommentById),
  commentService.getCommentById)
   router.patch('/:commentId/freeze{/:userId}',
    authentication()
   ,
    commentService.freezeComment)
  
  router.delete('/:commentId/hard-delete',
    authentication(),
    commentService.hardDeleteComment)
  
   router.patch('/:commentId/like', authentication(),
      validation(validators.likeComment)
        , commentService.likeComment)

  router.post('/:commentId/reply', authentication(),
    cloudFileUpload({ validation: fileValidation.image }).array('attachments', 2),
    validation(validators.replyOnComment),
    commentService.replyOnComment)

router.post('/', authentication(),
    cloudFileUpload({ validation: fileValidation.image }).array('attachments', 2),
    validation(validators.createComment),
    commentService.createComment)

  
export default router