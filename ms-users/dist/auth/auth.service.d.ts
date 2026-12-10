import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto/login.dto.js';
export declare class AuthService implements OnModuleInit {
    private readonly usersService;
    private readonly jwtService;
    private readonly configService;
    private dummyHash;
    constructor(usersService: UsersService, jwtService: JwtService, configService: ConfigService);
    onModuleInit(): Promise<void>;
    login(dto: LoginDto): Promise<{
        accessToken: string;
        tokenType: string;
        expiresIn: number;
        user: {
            id: string;
            username: string;
            email: string;
            roles: string[];
        };
    }>;
    logout(userId: string): Promise<void>;
}
