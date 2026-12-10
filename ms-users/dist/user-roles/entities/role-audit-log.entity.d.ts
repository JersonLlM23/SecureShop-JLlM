export type RoleAuditAction = 'ASSIGN' | 'REVOKE';
export declare class RoleAuditLog {
    id: string;
    actorUserId: string;
    targetUserId: string;
    roleId: string;
    accion: RoleAuditAction;
    requestId: string | null;
    fechaEvento: Date;
}
