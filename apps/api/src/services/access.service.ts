import type { Prisma, PrismaClient, Role } from '@prisma/client';
import { hasPermission } from '@ada/shared';
import { notFound } from '../lib/http.js';

/**
 * Which applications a staff member may see or act on.
 *
 * Every packet read (list, packet, PDFs) and every guide/committee action goes
 * through this one rule, so a role cannot reach a student it has no business
 * with by guessing an id. Out-of-scope reads answer 404, not 403, so the
 * response does not confirm that the application exists.
 */
export interface StaffActor {
  id: string;
  role: Role;
  directorateId: string | null;
}

/** Stages at which a student is at, or past, the reporting desk. */
const SECURITY_STAGES: Prisma.ApplicationWhereInput['status'] = {
  in: ['ACCEPTED', 'DOCUMENT_VERIFIED', 'SECURITY_PASS', 'IN_TRAINING'],
};

const NOTHING: Prisma.ApplicationWhereInput = { id: { in: [] } };

export const applicationScope = async (
  prisma: PrismaClient,
  actor: StaffActor,
): Promise<Prisma.ApplicationWhereInput> => {
  // Admin & HR and the Director work every case.
  if (hasPermission(actor.role, 'screening:read')) return {};

  switch (actor.role) {
    case 'COMMITTEE': {
      // A batch with named members is closed to everyone else. A batch with no
      // members on record is open to the whole committee (there is no screen
      // to name members yet, and the Director constitutes the committee).
      const [mine, staffed] = await Promise.all([
        prisma.committeeAssignment.findMany({ where: { userId: actor.id, isActive: true }, select: { batchId: true } }),
        prisma.committeeAssignment.findMany({ where: { isActive: true }, select: { batchId: true }, distinct: ['batchId'] }),
      ]);
      return {
        OR: [
          {
            status: 'COMMITTEE_REVIEW',
            OR: [
              { committeeBatchId: { in: mine.map((m) => m.batchId) } },
              { committeeBatchId: { notIn: staffed.map((s) => s.batchId) } },
            ],
          },
          // Their own past reviews stay readable.
          { reviews: { some: { committeeMemberId: actor.id } } },
        ],
      };
    }
    case 'GUIDE':
      return {
        OR: [
          { assignments: { some: { guideId: actor.id, isActive: true } } },
          // No guide named yet: guides of that directorate may pick it up.
          ...(actor.directorateId
            ? [
                {
                  directorateId: actor.directorateId,
                  assignments: { none: { isActive: true, guideId: { not: null } } },
                },
              ]
            : []),
        ],
      };
    case 'DIRECTORATE_HEAD':
      return actor.directorateId ? { directorateId: actor.directorateId } : NOTHING;
    case 'SECURITY':
      return { status: SECURITY_STAGES };
    case 'SPONSOR':
      return { sponsor: { userId: actor.id } };
    default:
      return NOTHING;
  }
};

/** Throws 404 unless the actor may see/act on this application. */
export const assertApplicationInScope = async (
  prisma: PrismaClient,
  actor: StaffActor | undefined,
  applicationId: string,
): Promise<void> => {
  if (!actor) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
  const scope = await applicationScope(prisma, actor);
  const hit = await prisma.application.findFirst({
    where: { AND: [{ id: applicationId, deletedAt: null }, scope] },
    select: { id: true },
  });
  if (!hit) throw notFound('APPLICATION_NOT_FOUND', 'Application not found');
};
