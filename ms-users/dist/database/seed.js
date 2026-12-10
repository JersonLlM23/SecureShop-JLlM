import { Logger, } from '@nestjs/common';
import { NestFactory, } from '@nestjs/core';
import * as argon2 from 'argon2';
import { seedAdministracion } from './seed-administracion.js';
import { DataSource, } from 'typeorm';
import { AppModule, } from '../app.module.js';
import { User, } from '../users/entities/user.entity.js';
import { Role, } from '../roles/entities/role.entity.js';
import { UserRole, } from '../user-roles/entities/user-role.entity.js';
const logger = new Logger('DatabaseSeed');
const rolesSeed = [
    'ADMIN',
    'OPERADOR',
    'CLIENTE',
];
const usersSeed = [
    {
        cedula: '1700000001',
        nombres: 'Administrador',
        apellidos: 'SecureShop',
        fechaNacimiento: '1990-01-01',
        username: 'admin',
        email: 'admin@secureshop.ec',
        telefono: '0990000001',
        password: 'AdminSeguro2026!',
        estado: true,
        roles: ['ADMIN'],
    },
    {
        cedula: '1700000002',
        nombres: 'Operador',
        apellidos: 'SecureShop',
        fechaNacimiento: '1992-01-01',
        username: 'operador',
        email: 'operador@secureshop.ec',
        telefono: '0990000002',
        password: 'OperadorSeguro2026!',
        estado: true,
        roles: ['OPERADOR'],
    },
    {
        cedula: '1700000003',
        nombres: 'Carlos',
        apellidos: 'Chacalán',
        fechaNacimiento: '1995-01-01',
        username: 'chacalan',
        email: 'chacalan@secureshop.ec',
        telefono: '0990000003',
        password: 'ClienteSeguro2026!',
        estado: true,
        roles: ['CLIENTE'],
    },
];
async function createOrGetRole(repository, roleName) {
    const existingRole = await repository.findOne({
        where: {
            rol: roleName,
        },
        withDeleted: true,
    });
    if (existingRole) {
        if (existingRole.fechaEliminacion) {
            await repository.restore(existingRole.id);
        }
        existingRole.estado =
            true;
        return repository.save(existingRole);
    }
    const newRole = repository.create({
        rol: roleName,
        estado: true,
    });
    return repository.save(newRole);
}
async function findExistingUser(repository, data) {
    const users = await repository.find({
        where: [
            {
                cedula: data.cedula,
            },
            {
                username: data.username,
            },
            {
                email: data.email,
            },
            {
                telefono: data.telefono,
            },
        ],
        withDeleted: true,
    });
    if (users.length === 0) {
        return null;
    }
    const uniqueIds = new Set(users.map((user) => user.id));
    if (uniqueIds.size > 1) {
        logger.error(`Conflicto detectado para ${data.username}`);
        for (const user of users) {
            logger.error([
                `ID=${user.id}`,
                `cedula=${user.cedula}`,
                `username=${user.username}`,
                `email=${user.email}`,
                `telefono=${user.telefono}`,
            ].join(' | '));
        }
        throw new Error([
            'Existen varios usuarios que coinciden',
            'con diferentes campos únicos.',
            `Usuario seed: ${data.username}`,
        ].join(' '));
    }
    return users[0];
}
async function createOrUpdateUser(repository, data) {
    let user = await findExistingUser(repository, data);
    const passwordHash = await argon2.hash(data.password, {
        type: argon2.argon2id,
    });
    if (user) {
        logger.log(`Usuario existente encontrado: ${user.username}`);
        if (user.fechaEliminacion) {
            await repository.restore(user.id);
            logger.log(`Usuario restaurado: ${user.username}`);
        }
        user.cedula =
            data.cedula;
        user.nombres =
            data.nombres;
        user.apellidos =
            data.apellidos;
        user.fechaNacimiento =
            data.fechaNacimiento;
        user.username =
            data.username;
        user.email =
            data.email;
        user.telefono =
            data.telefono;
        user.passwordHash =
            passwordHash;
        user.estado =
            data.estado;
        return repository.save(user);
    }
    logger.log(`Creando usuario: ${data.username}`);
    user =
        repository.create({
            cedula: data.cedula,
            nombres: data.nombres,
            apellidos: data.apellidos,
            fechaNacimiento: data.fechaNacimiento,
            username: data.username,
            email: data.email,
            telefono: data.telefono,
            passwordHash,
            estado: data.estado,
        });
    return repository.save(user);
}
async function assignRole(repository, user, role) {
    const existingRelation = await repository.findOne({
        where: {
            userId: user.id,
            roleId: role.id,
        },
    });
    if (existingRelation) {
        if (!existingRelation.estado) {
            existingRelation.estado =
                true;
            await repository.save(existingRelation);
            logger.log(`Rol ${role.rol} reactivado para ${user.username}`);
        }
        else {
            logger.log(`Rol ${role.rol} ya asignado a ${user.username}`);
        }
        return;
    }
    const userRole = repository.create({
        userId: user.id,
        roleId: role.id,
        estado: true,
    });
    await repository.save(userRole);
    logger.log(`Rol ${role.rol} asignado a ${user.username}`);
}
async function seed() {
    const app = await NestFactory
        .createApplicationContext(AppModule, {
        logger: [
            'log',
            'error',
            'warn',
        ],
    });
    try {
        logger.log('========================================');
        logger.log('Iniciando siembra de base de datos...');
        logger.log('========================================');
        const dataSource = app.get(DataSource);
        const roleRepository = dataSource.getRepository(Role);
        const userRepository = dataSource.getRepository(User);
        const userRoleRepository = dataSource.getRepository(UserRole);
        logger.log('');
        logger.log('Registrando roles...');
        const roles = new Map();
        for (const roleName of rolesSeed) {
            const role = await createOrGetRole(roleRepository, roleName);
            roles.set(roleName, role);
            logger.log(`Rol disponible: ${role.rol}`);
        }
        const admin = roles.get('ADMIN');
        if (!admin)
            throw new Error('No se encontró el rol ADMIN para sembrar Administración');
        await seedAdministracion(dataSource, admin.id);
        logger.log('Módulo Administración y menús disponibles para ADMIN');
        logger.log('');
        logger.log('Registrando usuarios...');
        for (const userData of usersSeed) {
            const user = await createOrUpdateUser(userRepository, userData);
            logger.log(`Usuario disponible: ${user.username}`);
            for (const roleName of userData.roles) {
                const role = roles.get(roleName);
                if (!role) {
                    throw new Error(`Rol no encontrado en memoria: ${roleName}`);
                }
                await assignRole(userRoleRepository, user, role);
            }
        }
        const totalUsers = await userRepository.count();
        const totalRoles = await roleRepository.count();
        const totalUserRoles = await userRoleRepository.count();
        logger.log('');
        logger.log('========================================');
        logger.log('SIEMBRA COMPLETADA CORRECTAMENTE');
        logger.log('========================================');
        logger.log(`Usuarios activos en BD: ${totalUsers}`);
        logger.log(`Roles activos en BD: ${totalRoles}`);
        logger.log(`Asignaciones usuario-rol: ${totalUserRoles}`);
        logger.log('----------------------------------------');
        logger.log('Credenciales de prueba disponibles:');
        for (const userData of usersSeed) {
            logger.log(`  [${userData.roles.join(', ')}] username=${userData.username} | email=${userData.email} | password=${userData.password}`);
        }
        logger.log('========================================');
    }
    catch (error) {
        logger.error('========================================');
        logger.error('ERROR DURANTE LA SIEMBRA');
        logger.error('========================================');
        if (error instanceof Error) {
            logger.error(error.message);
            logger.error(error.stack);
        }
        else {
            logger.error(String(error));
        }
        process.exitCode =
            1;
    }
    finally {
        await app.close();
    }
}
await seed();
//# sourceMappingURL=seed.js.map