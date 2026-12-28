import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from 'src/database/entities/product.entity';
import { Seller } from 'src/database/entities/seller.entity';
import { Repository } from 'typeorm';
import { ProductCreateDto, ProductUpdateDto, UploadProductImageDto } from './product.dto';
import { RepositoryHelper } from 'src/common/helpers/repository.helper';
import { Store } from 'src/database/entities/store.entity';
import { assertOwnProduct, toEntityId } from 'src/common/helpers/product-ownership.helper';
import { SlugHelper } from 'src/common/helpers/slug.helper';
import { ProductImage } from 'src/database/entities/product-image.entity';
import { MinioService } from 'src/common/services/minio.service';
import { SubProductCategories } from 'src/database/entities/sub-product_categories.entity';

@Injectable()
export class ProductService {
    constructor (
        private readonly repositoryHelper: RepositoryHelper,
        private readonly minioService: MinioService,
        @InjectRepository(Seller) private readonly sellerRepository: Repository<Seller>,
        @InjectRepository(Product) private readonly productRepository: Repository<Product>,
        @InjectRepository(Store) private readonly storetRepository: Repository<Store>,
        @InjectRepository(ProductImage) private readonly productImageRepository: Repository<ProductImage>,
        @InjectRepository(SubProductCategories) private readonly subProductCategoriesRepository: Repository<SubProductCategories>,
    ){}

    async getDataAll(seller_id: number){
        try {
            const store = await this.storetRepository.findOne({
                where: {
                    seller: {id: seller_id}
                }
            })

            if(!store){
                throw new NotFoundException("Store is not found")
            }

            const product = await this.productRepository.find({
                where: {
                    store: {
                        id: store.id
                    }
                },
                relations: {
                    product_image: true,
                    sub_product_categories: true
                }
            })

            if (product.length === 0) {
                throw new NotFoundException("Product is not found")
            }

            // Object name relatif; klien meresolve lewat /api/files.
            const formattedProduct = product;

            return {
                status: "success",
                data: formattedProduct
            }
            
        } catch (error) {
            throw error;
        }
    }

    async create(seller_id: number, dto: ProductCreateDto, sub_categories_id: number){
        
        try {
            const seller = await this.sellerRepository.findOne({
                where: {
                    id: seller_id
                }
            })
            if (!seller) {
                throw new NotFoundException("Seller is not found")
            }
            const store = await this.storetRepository.findOne({
                where: {
                    seller: {id: seller_id}
                }
            })

            if (!store) {
                throw new NotFoundException("Store is not found")
            }

            const sub_product_categories = await this.subProductCategoriesRepository.findOne({
                where: {
                    id: sub_categories_id
                }
            })

            if (!sub_product_categories) {
                throw new NotFoundException("Sub product categories is not found")
            }

            const slug = SlugHelper.generateWithTimestamp(dto.name);    

            const product = await this.repositoryHelper.createAndSave(
                this.productRepository,
                {
                    name: dto.name,
                    slug: slug,
                    description: dto.description,
                    isLifeFlower: dto.isLifeFlower,
                    price: dto.price,
                    weight: dto.weight,
                    sub_product_categories: {
                        id: sub_categories_id
                    },
                    store: {
                        id: store.id
                    },
                }
            )
            
            return {
                status: "success",
                message: "Product successfully created",
                data: {
                    id: product.id,
                    name: product.name,
                    slug: product.slug,
                }
            } 
        } catch (error) {
            throw error;
        }
    }

    async uploadImages(
        seller_id: number,
        product_id: number,
        files: Express.Multer.File[],
        defaultIndex?: number,
    ) {
        product_id = await assertOwnProduct(this.productRepository, seller_id, product_id);

        if (
            defaultIndex !== undefined ||
            files.length > 0
        ) {
            await this.productImageRepository.update(
                {
                    product: {
                        id: product_id,
                    },
                    isDefault: true,
                },
                {
                    isDefault: false,
                },
            );
        }

        const images: ProductImage[] = [];

        console.log("upload "+files.length+" files");
        for (const [index, file] of files.entries()) {
            const uploaded =
                await this.minioService.upload(
                    'products',
                    file,
                );

            

            const image =
                await this.repositoryHelper.createAndSave(
                    this.productImageRepository,
                    {
                        image_url: uploaded.path,
                        isDefault:
                            defaultIndex !== undefined
                                ? index == defaultIndex
                                : index == 0, // file pertama jadi default
                        product: {
                            id: product_id,
                        },
                    },
                );

            images.push(image);
        }

        return {
            status: 'success',
            message:
                'Upload image product is successfully',
            total: images.length,
            data: images,
        };
    }

    async setDefaultImage(
        seller_id: number,
        image_id: number,
        product_id: number,
    ) {
        product_id = await assertOwnProduct(this.productRepository, seller_id, product_id);

        const imageId = toEntityId(image_id);
        const imageExists = imageId !== null && await this.productImageRepository.exists({
            where: { id: imageId, product: { id: product_id } },
        });
        if (!imageExists) {
            throw new NotFoundException("Product image is not found")
        }

        await this.productImageRepository.update(
            {
                product: {
                    id: product_id,
                },
            },
            {
                isDefault: false,
            },
        );

        await this.productImageRepository.update(
            {
                id: imageId,
            },
            {
                isDefault: true,
            },
        );

        return {
            status: "success",
            message: "Set image default is successfully"
        }
    }

    async update(seller_id: number, product_id: number, dto: ProductUpdateDto){
        try {
            product_id = await assertOwnProduct(this.productRepository, seller_id, product_id);

            let slug: string | undefined;

            if (dto.name) {
                slug = SlugHelper.generateWithTimestamp(
                    dto.name,
                );
            }

            if (dto.sub_product_categories_id !== undefined) {
                const subCategoryExists = await this.subProductCategoriesRepository.exists({
                    where: {
                        id: dto.sub_product_categories_id
                    }
                })

                if (!subCategoryExists) {
                    throw new NotFoundException("Sub product categories is not found")
                }
            }

            // Field yang tidak dikirim (undefined) dilewati TypeORM.
            await this.productRepository.update(
                {id: product_id},
                {
                    name: dto.name,
                    slug: slug,
                    description: dto.description,
                    price: dto.price,
                    isLifeFlower: dto.isLifeFlower,
                    weight: dto.weight,
                    sub_product_categories:
                        dto.sub_product_categories_id !== undefined
                            ? { id: dto.sub_product_categories_id }
                            : undefined,
                }
            )

            return {
                status: "success",
                message: "Product is successfully updated"
            }
        } catch (error) {
            throw error;
        }
    }

    async delete(seller_id: number, product_id: number){
        try {
            product_id = await assertOwnProduct(this.productRepository, seller_id, product_id);

            const productImages =
                await this.productImageRepository.find({
                    where: {
                        product: {
                            id: product_id,
                        },
                    },
                });

            await Promise.all(
                productImages.map((image) =>
                    this.minioService.delete(
                        image.image_url.replace(/^\//, ''),
                    ),
                ),
            );
            // console.log(productImages);

            // for (const image of productImages) {
            //     console.log(image.image_url);
            // }

            await this.productImageRepository.delete({
                product: {
                    id: product_id,
                },
            });

            await this.productRepository.delete({id: product_id})

            return {
                status: "success",
                message: "Product is successfully deleted"
            }
        } catch (error) {
            throw error;
        }
    }


}
