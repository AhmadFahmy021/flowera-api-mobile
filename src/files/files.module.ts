import { Module } from '@nestjs/common';

import { CommonModule } from 'src/common/common.module';
import { FilesController } from './files.controller';

@Module({
  controllers: [FilesController],
  imports: [CommonModule],
})
export class FilesModule {}
