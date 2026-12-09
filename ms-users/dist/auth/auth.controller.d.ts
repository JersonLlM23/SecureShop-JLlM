import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto/login.dto.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user/authenticated-user.interface.js';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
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
    me(user: AuthenticatedUser): AuthenticatedUser;
    logout(user: AuthenticatedUser): Promise<void>;
}
