import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DataSource, Repository } from 'typeorm';

import { AppModule } from '../app.module.js';
import { Category } from '../categories/entities/category.entity.js';
import { Product } from '../products/entities/product.entity.js';

const logger = new Logger('DatabaseSeed');

const categoriesSeed = [
  {
    nombre: 'Electrónica',
    descripcion: 'Dispositivos y equipos electrónicos',
  },
  {
    nombre: 'Accesorios',
    descripcion: 'Periféricos y accesorios de computación',
  },
] as const;

const productsSeed = [
  {
    nombre: 'Laptop Pro',
    descripcion: 'Laptop de alto rendimiento para profesionales',
    precio: '1500.00',
    stock: 10,
    categoria: 'Electrónica',
  },
  {
    nombre: 'Teclado Mecánico',
    descripcion: 'Teclado mecánico retroiluminado',
    precio: '80.00',
    stock: 50,
    categoria: 'Accesorios',
  },
  {
    nombre: 'Mouse Inalámbrico',
    descripcion: 'Mouse inalámbrico ergonómico',
    precio: '25.50',
    stock: 100,
    categoria: 'Accesorios',
  },
  {
    nombre: 'Monitor 27"',
    descripcion: 'Monitor LED de 27 pulgadas',
    precio: '320.00',
    stock: 20,
    categoria: 'Electrónica',
  },
] as const;

async function createOrGetCategory(
  repository: Repository<Category>,
  nombre: string,
  descripcion: string,
): Promise<Category> {
  const existing = await repository.findOne({
    where: {
      nombre,
    },
    withDeleted: true,
  });

  if (existing) {
    if (existing.fechaEliminacion) {
      await repository.restore(existing.id);
      logger.log(`Categoría restaurada: ${nombre}`);
    }

    existing.estado = true;
    existing.descripcion = existing.descripcion ?? descripcion;

    return repository.save(existing);
  }

  const created = repository.create({
    nombre,
    descripcion,
    estado: true,
  });

  return repository.save(created);
}

async function createOrUpdateProduct(
  repository: Repository<Product>,
  categoryId: string,
  data: (typeof productsSeed)[number],
): Promise<Product> {
  let product = await repository.findOne({
    where: {
      nombre: data.nombre,
    },
    withDeleted: true,
  });

  if (product) {
    if (product.fechaEliminacion) {
      await repository.restore(product.id);
      logger.log(`Producto restaurado: ${data.nombre}`);
    }

    product.descripcion = data.descripcion;
    product.precio = data.precio;
    product.stock = data.stock;
    product.estado = true;
    product.categoryId = categoryId;

    return repository.save(product);
  }

  product = repository.create({
    nombre: data.nombre,
    descripcion: data.descripcion,
    precio: data.precio,
    stock: data.stock,
    estado: true,
    categoryId,
  });

  return repository.save(product);
}

async function seed(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  try {
    logger.log('========================================');
    logger.log('Iniciando siembra de product_db...');
    logger.log('========================================');

    const dataSource = app.get(DataSource);

    const categoryRepository = dataSource.getRepository(Category);
    const productRepository = dataSource.getRepository(Product);

    const categories = new Map<string, Category>();

    for (const data of categoriesSeed) {
      const category = await createOrGetCategory(
        categoryRepository,
        data.nombre,
        data.descripcion,
      );

      categories.set(data.nombre, category);
      logger.log(`Categoría disponible: ${category.nombre}`);
    }

    for (const data of productsSeed) {
      const category = categories.get(data.categoria);

      if (!category) {
        throw new Error(`Categoría no encontrada en memoria: ${data.categoria}`);
      }

      const product = await createOrUpdateProduct(
        productRepository,
        category.id,
        data,
      );

      logger.log(
        `Producto disponible: ${product.nombre} (stock=${product.stock})`,
      );
    }

    const totalCategories = await categoryRepository.count();
    const totalProducts = await productRepository.count();

    logger.log('========================================');
    logger.log('SIEMBRA COMPLETADA CORRECTAMENTE');
    logger.log('========================================');
    logger.log(`Categorías en BD: ${totalCategories}`);
    logger.log(`Productos en BD: ${totalProducts}`);
  } catch (error: unknown) {
    logger.error('========================================');
    logger.error('ERROR DURANTE LA SIEMBRA');
    logger.error('========================================');

    if (error instanceof Error) {
      logger.error(error.message);
      logger.error(error.stack);
    } else {
      logger.error(String(error));
    }

    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

await seed();
