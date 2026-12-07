import { Injectable} from '@nestjs/common';
import {ConfigService} from '@nestjs/config';
import {v2 as cloudinary} from 'cloudinary';
import { Readable } from 'stream';
import Multer from 'multer';

export type UploadedImage = {url:string,publicId:string};

@Injectable()
export class CloudinaryService {

    constructor(config: ConfigService) {
    cloudinary.config({
      cloud_name: config.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: config.get<string>('CLOUDINARY_API_KEY'),
      api_secret: config.get<string>('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  uploadImage(file:Express.Multer.File):Promise<UploadedImage>{
    return new Promise((resolve,reject)=> {
        const stream = cloudinary.uploader.upload_stream(
            {folder:'servora/services', resource_type: 'image'},
            (error,result)=>{
                if(error || !result){
                    return reject(error ?? new Error('Image upload failed'));
                }
                resolve({url:result.secure_url,publicId:result.public_id});
            },
        );
        Readable.from(file.buffer).pipe(stream);
    });
  }

  async deleteImage(publicId:string):Promise<void>{
    await cloudinary.uploader.destroy(publicId);
  }
}
