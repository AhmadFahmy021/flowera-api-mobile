import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { Roles } from 'src/guards/roles.decorator';
import { RolesGuard } from 'src/guards/roles.guard';
import { SubProductCategoriesService } from './sub-product-categories.service';
import { SubProductCategoriesCreateDto, SubProductCategoriesUpdateDto } from './sub-product-categories.dto';

@Controller('admin/sub-product-categories')
// Sebelumnya tanpa guard: siapa pun (tanpa login) bisa membuat/menghapus
// sub-kategori. Sekarang khusus admin, sama seperti product-categories.
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class SubProductCategoriesController {
  constructor(private readonly subProductCategoriesService: SubProductCategoriesService) {}
  
  @Get("")
  getDataAll(){
    return this.subProductCategoriesService.getAllData()
  }

  @Post("create")
  create(@Body() dto: SubProductCategoriesCreateDto){
    return this.subProductCategoriesService.create(dto)
  }

  @Put("update/:sub_product_categories_id")
  update(@Param("sub_product_categories_id") param: number, @Body() dto: SubProductCategoriesUpdateDto){
    return this.subProductCategoriesService.update(param, dto)
  }

  @Delete("delete/:sub_product_categories_id")
  delete(@Param("sub_product_categories_id") param: number){
    console.log(param);
    
    return this.subProductCategoriesService.deleted(param)
  }
}
