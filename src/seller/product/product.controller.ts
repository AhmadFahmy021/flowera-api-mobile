import { Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UploadedFile, UploadedFiles, UseGuards } from '@nestjs/common';
import { ProductService } from './product.service';
import { RolesGuard } from 'src/guards/roles.guard';
import { Roles } from 'src/guards/roles.decorator';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { ProductCreateDto, ProductUpdateDto, UploadProductImageDto } from './product.dto';
import { UploadFile } from 'src/common/decorators/upload-file.decorator';
import { UploadFiles } from 'src/common/decorators/upload-files.decorator';

@Controller('seller/product')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('seller')
export class ProductController {
  constructor(private readonly productService: ProductService) {}
  @Get('')
  getAllData(@Req() req){
    const seller_id = req.user.sid;
    return this.productService.getDataAll(seller_id)
  }

  @Post('create')
  create(@Req() req, @Body() dto: ProductCreateDto){
    const seller_id = req.user.sid;
    return this.productService.create(seller_id, dto, dto.sub_product_categories_id)
  }
  
  @Put('update')
  update(@Req() req, @Query('product') product_id: number, @Body() dto: ProductUpdateDto){
    return this.productService.update(req.user.sid, product_id, dto)
  }

  @Delete('delete')
  delete(@Req() req, @Query('product') product_id: number){
    return this.productService.delete(req.user.sid, product_id);
  }

  @Post(':product_id/images')
  @UploadFiles('products')
  uploadImages(
      @Req() req,
      @Param('product_id')
      product_id: number,

      @UploadedFiles()
      files: Express.Multer.File[],

      @Body()
      dto: UploadProductImageDto,
  ){
      return this.productService.uploadImages(
          req.user.sid,
          product_id,
          files,
          dto.defaultIndex
      );
  }

  @Post('images/default/:imageProduct')
  setDefaultImage(@Req() req, @Param("imageProduct") image_product_id: number, @Body("product_id") product_id: number){
    return this.productService.setDefaultImage(req.user.sid, image_product_id, product_id)
  }
}
