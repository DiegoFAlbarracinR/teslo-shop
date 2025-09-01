import { Request } from "express";

export const fileFilter = ( req: Request, file: Express.Multer.File, callback: Function ) => {
    if( !file ) callback( new Error('File is empty'), false );
    const fileExtension = file.mimetype.split('/')[1];
    const validExtensions = ['png', 'jpg', 'jpeg', 'gif'];
    if( validExtensions.includes( fileExtension ) ) callback( null, true );
    else callback( null, false );
};