import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException, Delete } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PaginationDto } from '../common/dtos/pagination.dto';
import { validate as isUUID } from 'uuid';
import { Product, ProductImage } from './entities';
import { User } from 'src/auth/entities/user.entity';

@Injectable()
export class ProductsService {

  private readonly logger = new Logger('ProductService');//Para visualizar mejor algun error en los logs de Nest

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductImage)
    private readonly productImageRepository: Repository<ProductImage>,
    private readonly dataSource: DataSource
  ){}

  async create(createProductDto: CreateProductDto, user: User) {
    try {
      const {images = [], ...productDetails} = createProductDto;
      const producto = this.productRepository.create( {
        ...productDetails,
        images: images.map( image => this.productImageRepository.create({ url: image }) ),
        user: user,
      } );
      await this.productRepository.save( producto );
      return {...producto, images};

    } catch (error) {
      //Creamos un método para manejo de errores en la BD
      this.handdleDBExceptions( error );
    }
  }

  async findAll(paginationDto: PaginationDto) {
    const { limit = 10, offset = 0 } = paginationDto;
    try {
      const productos = await this.productRepository.find({
        take: limit,
        skip: offset,
        relations: {
          images: true
        }
      });
      return productos.map( ({images, ...rest}) => ({
        ...rest,
        images: images?.map( img => img.url )
      }) );
    } catch (error) {
      this.handdleDBExceptions( error );
    }
  }

  async findOne(term: string) {
    let producto: Product | null;
    if(isUUID(term)) {
      producto = await this.productRepository.findOneBy({ id: term });
    } else {
      const queryBuilder = this.productRepository.createQueryBuilder('prod');
      producto = await queryBuilder
      .where('UPPER(title) = :title or slug = :slug', {
        title: term.toUpperCase(),
        slug: term.toLowerCase(),
      })
      .leftJoinAndSelect('prod.images','prodImages')
      .getOne();
    }
    if(!producto) throw new NotFoundException(`Product with id ${term} not found`);
    return producto;
  }

  async findOnePlain( term: string) {
    const { images = [], ...rest } = await this.findOne( term );
    return {
      ...rest,
      images: images.map( image => image.url ),
    }
  }

  async update(id: string, updateProductDto: UpdateProductDto, user: User) {

    const {images, ...toUpdate} = updateProductDto;
    const producto = await this.productRepository.preload({
      id: id,
      ...toUpdate,
    });

    if(!producto) throw new NotFoundException(`Product not found with id: ${ id }`);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    
    try {

      if( images ) {
        await queryRunner.manager.delete( ProductImage, { product: { id }} )
        producto.images = images.map( 
          image => this.productImageRepository.create({ url: image }) 
        );
      }
      producto.user = user;
      await queryRunner.manager.save( producto );
      await queryRunner.commitTransaction();
      await queryRunner.release();
      return this.findOnePlain( id );

    } catch (error) {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
      this.handdleDBExceptions(error);
    }

  }

  async remove(id: string) {
    const producto = await this.findOne( id );
    try {
      await this.productRepository.remove( producto );
    } catch (error) {
      this.handdleDBExceptions( error );
    }
    return `This action removes a #${id} product`;
  }

  private handdleDBExceptions( error: any ) {
    if(error.code === '23505') throw new BadRequestException(error.detail);
    this.logger.error(error);
    throw new InternalServerErrorException ('Unexpected error, check server log');
  }

  async deleteAllProducts() {
    const query = this.productRepository.createQueryBuilder('product');
    try {
      return await query
      .delete()
      .where({})
      .execute();
      
    } catch (error) {
      this.handdleDBExceptions( error );
    }
  }

}
