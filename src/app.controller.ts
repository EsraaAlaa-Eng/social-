import cors from "cors";
import { config } from "dotenv";
import type { Express, Request, Response } from "express";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { resolve } from "node:path";
import { pipeline } from "node:stream";
import { promisify } from "node:util";
import { connectDB } from "./DB/connection.db";
import { authRouter, initializeIo, PostRouter, userRouter } from "./modules";
import { getFile } from "./utils/multer/s3.config";
import {
  BadRequestException,
  globalErrorHandling,
} from "./utils/response/error.response";
import { chatRouter } from "./modules/chat";
config({ path: resolve("./config/.env.development") });
const createS3WriteStream = promisify(pipeline);


const limiter = rateLimit({
  windowMs: 60 * 60000,
  limit: 2000,
  message: "error to many request ,please try again later  ",
  statusCode: 429,
});

const bootstrap = async (): Promise<void> => {
  const app: Express = express();
  const port: number | string = process.env.PORT || 3000;
  app.use(
    cors({
      origin: ["http://localhost:5500", "http://127.0.0.1:5500"], //  "http://127.0.0.1:5500"
      credentials: true,
    })
  );
  await connectDB();

  app.use(cors(), express.json(), helmet(), limiter);

  app.use("/auth", authRouter);
  app.use("/user", userRouter);
  app.use("/post", PostRouter);
  app.use('/chat',chatRouter)

  app.get("/", (req: Request, res: Response) => {
    res.json({
      message: `Welcome to ${process.env.APPLICATION_NAME} home page 📱🌼`,
    });
  });

  app.get(
    "/upload/*path",
    async (req: Request, res: Response): Promise<void> => {
      const { path } = req.params as unknown as { path: string[] };
      const Key = path.join("/");
      const s3Response = await getFile({ Key });
    //  console.log(s3Response.Body);

      if (!s3Response?.Body) {
        throw new BadRequestException("fail to get file from s3");
      }
      res.setHeader("Access-Control-Allow-Origin", "*"); // أو frontend origin لو عايز أمان أكتر
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader(
        "Access-Control-Expose-Headers",
        "Content-Disposition, Content-Type"
      );
      res.setHeader(
        "Content-Type",
        s3Response.ContentType || "application/octet-stream"
      );
      return await createS3WriteStream(
        s3Response.Body as NodeJS.ReadableStream,
        res
      );
    }
  );

  app.use("{/*dummy}", (req: Request, res: Response): Response => {
    return res.status(404).json({
      message:
        " invalid application routing ,please check the method and url ❌",
    });
  });

  //global error handling
  app.use(globalErrorHandling);

  const httpServer = app.listen(port, () => {
    console.log(`server is running on ${port} 🚀`);
  });
initializeIo(httpServer)
 

};

export default bootstrap;
