import { calculateScores } from '@/lib/roundScores';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import prisma from '@/lib/prisma';

// POST - Force advance to next phase (Debug/Emergency tool)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ code: string }> }
) {
    try {
        const { code } = await params;
        const user = await getCurrentUser();
        if (!user) {
            return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }

        return await prisma.$transaction(async (tx) => {
            const room = await tx.room.findUnique({
                where: { code: code.toUpperCase() },
                include: {
                    gameRounds: {
                        orderBy: { roundNumber: 'desc' },
                        take: 1,
                        include: {
                            submissions: true,
                            votes: true,
                        }
                    },
                    players: true,
                },
            });

            if (!room) {
                return NextResponse.json({ success: false, error: 'Room not found' }, { status: 404 });
            }

            // Only host can force next phase
            if (room.hostId !== user.id) {
                return NextResponse.json({ success: false, error: 'Only host can force next phase' }, { status: 403 });
            }

            const currentRound = room.gameRounds[0];
            if (room.status !== 'PLAYING' || !currentRound) {
                return NextResponse.json({ success: false, error: 'No active round' }, { status: 400 });
            }

            let nextPhase = '';

            switch (currentRound.phase) {
                case 'STORYTELLER_TURN':
                    return NextResponse.json({ success: false, error: 'The storyteller must choose a card first' }, { status: 400 });
                case 'PLAYER_SUBMISSION':
                    if (!currentRound.storytellerCardId || currentRound.submissions.length < 2) {
                        return NextResponse.json({ success: false, error: 'At least two cards including the storyteller card are required' }, { status: 400 });
                    }
                    nextPhase = 'VOTING';
                    break;
                case 'VOTING':
                    nextPhase = 'RESULTS';
                    await calculateScores(tx, currentRound.id, room.players, currentRound.storytellerPlayerId);
                    break;
                case 'RESULTS':
                    // For results, use the next-round endpoint logic usually, but here we just return error saying use "Next Round" button
                    return NextResponse.json({ success: false, error: 'Use "Next Round" button for RESULTS phase' }, { status: 400 });
                default:
                    return NextResponse.json({ success: false, error: 'Unknown phase' }, { status: 400 });
            }

            if (nextPhase) {
                await tx.gameRound.update({
                    where: { id: currentRound.id },
                    data: { phase: nextPhase },
                });
                console.log(`[Force Next] Advanced round ${currentRound.id} from ${currentRound.phase} to ${nextPhase}`);
            }

            return NextResponse.json({ success: true, nextPhase });
        });
    } catch (error) {
        console.error('Force next error:', error);
        return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
    }
}
