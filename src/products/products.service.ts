import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import { PaginationDto } from '../common/dtos/pagination.dto';
import { validate as isUUID } from 'uuid';

@Injectable()
export class ProductsService {

  private readonly logger = new Logger('ProductService');//Para visualizar mejor algun error en los logs de Nest

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>
  ){}

  async create(createProductDto: CreateProductDto) {
    try {

      const producto = this.productRepository.create( createProductDto );
      await this.productRepository.save( producto );
      return producto;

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
        skip: offset
      });
      return productos;
    } catch (error) {
      this.handdleDBExceptions( error );
    }
  }

  async findOne(term: string) {
    let producto: Product | null;
    if(isUUID(term)) {
      producto = await this.productRepository.findOneBy({ id: term });
    } else {
      const queryBuilder = this.productRepository.createQueryBuilder();
      producto = await queryBuilder
      .where('UPPER(title) = :title or slug = :slug', {
        title: term.toUpperCase(),
        slug: term.toLowerCase(),
      }).getOne();
    }
    if(!producto) throw new NotFoundException(`Product with id ${term} not found`);
    return producto;
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const producto = await this.productRepository.preload({
      id: id,
      ...UpdateProductDto
    });
    if(!producto) throw new NotFoundException(`Product not found with id: ${ id }`);
    try {
      await this.productRepository.save( producto );
      return producto;
    } catch (error) {
      this.handdleDBExceptions(error);
    }
  }

  async remove(id: string) {
    const producto = await this.findOne( id );
    try {
      await this.productRepository.remove(producto);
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

}
