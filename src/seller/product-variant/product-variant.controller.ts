import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, Query, Req, UploadedFile, UseGuards } from '@nestjs/common';
import { ProductVariantService } from './product-variant.service';
import { ProductVariantCreateDto, ProductVariantUpdateDto } from './product-variant.dto';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { Roles } from 'src/guards/roles.decorator';
import { UploadFile } from 'src/common/decorators/upload-file.decorator';

@Controller('seller/product-variant')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("seller")
export class ProductVariantController {
  constructor(private readonly productVariantService: ProductVariantService) {}

  @Get("")
  getDataByProduct(@Req() req, @Body("product") product_id?: number, @Query("product") product_query?: string){
    const seller_id = req.user.sid;
    const productId = product_query !== undefined ? Number(product_query) : product_id;

    if (productId === undefined || Number.isNaN(productId)) {
      throw new BadRequestException('product is required');
    }

    return this.productVariantService.getAllDataProductVariantByProductId(seller_id, productId)
  }
  @Post("create")
  @UploadFile("variants")
  create(@Req() req, @Body() dto: ProductVariantCreateDto, @UploadedFile() file: Express.Multer.File){
    return this.productVariantService.create(req.user.sid, dto.product_id, dto, file);
  }
  @Put("update/:product_variant_id")
  @UploadFile("variants")
  update(@Req() req, @Param("product_variant_id") param, @Body() dto: ProductVariantUpdateDto, @UploadedFile() file: Express.Multer.File){
    return this.productVariantService.update(req.user.sid, param, dto, file);
  }
  @Delete("delete/:product_variant_id")
  delete(@Req() req, @Param("product_variant_id") param){
    return this.productVariantService.deleted(req.user.sid, param)
  }
}
