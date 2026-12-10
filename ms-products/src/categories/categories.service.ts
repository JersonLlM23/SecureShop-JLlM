import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { Category } from './entities/category.entity.js';

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: string }).code === '23505';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  async findAll(pagination: PaginationQueryDto) {
    const { page, limit } = pagination;

    const [data, total] = await this.categoryRepository.findAndCount({
      order: {
        fechaCreacion: 'DESC',
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Category> {
    const category = await this.categoryRepository.findOne({
      where: {
        id,
      },
    });

    if (!category) {
      throw new NotFoundException('Categoría no encontrada');
    }

    return category;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const category = this.categoryRepository.create({
      nombre: dto.nombre,
      descripcion: dto.descripcion ?? null,
      estado: dto.estado ?? true,
    });

    try {
      return await this.categoryRepository.save(category);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('La categoría ya existe');
      }

      throw error;
    }
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOne(id);

    if (dto.nombre !== undefined) {
      category.nombre = dto.nombre;
    }

    if (dto.descripcion !== undefined) {
      category.descripcion = dto.descripcion ?? null;
    }

    if (dto.estado !== undefined) {
      category.estado = dto.estado;
    }

    try {
      return await this.categoryRepository.save(category);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('La categoría ya existe');
      }

      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const result = await this.categoryRepository.softDelete(id);

    if (!result.affected) {
      throw new NotFoundException('Categoría no encontrada');
    }
  }
}
