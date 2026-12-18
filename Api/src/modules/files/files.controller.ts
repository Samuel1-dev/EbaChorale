import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { SkipResponseTransform } from '../../common/decorators/skip-response-transform.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { SafeUuidPipe } from '../../common/pipes/safe-uuid.pipe';
import { UploadFileMetadataDto } from './dto/files.dto';
import { FilesService } from './files.service';

@ApiTags('Files & Storage')
@ApiBearerAuth('JWT-auth')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 510 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ResponseMessage('Fichier téléversé avec succès.')
  @ApiOperation({
    summary: 'Téléverser une photo, un audio ou une pièce jointe de manière sécurisée',
  })
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadFileMetadataDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.filesService.uploadFile(
      file,
      dto,
      user.userId,
      user.isSuperAdmin,
    );
  }

  @Get(':fileId/access')
  @ResponseMessage('Lien sécurisé généré avec succès.')
  @ApiOperation({
    summary: "Obtenir un lien temporaire d'accès au fichier (sans chemin interne)",
  })
  async getSignedAccess(
    @Param('fileId', SafeUuidPipe) fileId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.filesService.getSignedAccess(
      fileId,
      user.userId,
      user.isSuperAdmin,
    );
  }

  @Get(':fileId/download')
  @SkipResponseTransform()
  @ApiOperation({ summary: 'Télécharger le fichier via flux sécurisé' })
  async download(
    @Param('fileId', SafeUuidPipe) fileId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const file = await this.filesService.getFileContent(
      fileId,
      user.userId,
      user.isSuperAdmin,
    );
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${file.originalName}"`,
    );
    res.send(file.buffer);
  }

  @Delete(':fileId')
  @ResponseMessage('Fichier supprimé avec succès.')
  @ApiOperation({ summary: 'Supprimer un fichier téléversé' })
  async remove(
    @Param('fileId', SafeUuidPipe) fileId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.filesService.deleteFile(fileId, user.userId, user.isSuperAdmin);
  }
}
