import type { Prisma } from '@prisma/client';

export async function calculateScores(
    tx: Prisma.TransactionClient,
    roundId: string,
    players: { id: string; score: number }[],
    storytellerId: string
) {
    const round = await tx.gameRound.findUnique({
        where: { id: roundId },
        include: {
            submissions: true,
            votes: true,
        },
    });

    if (!round) return;

    const storytellerCardId = round.storytellerCardId;
    const votes = round.votes;

    // Count votes for storyteller's card
    const votesForStoryteller = votes.filter((v) => v.cardId === storytellerCardId).length;
    const totalVoters = players.length - 1; // Excluding storyteller

    const playerPoints: Record<string, number> = {};

    // Initialize points
    players.forEach((p) => (playerPoints[p.id] = 0));

    if (votesForStoryteller === 0 || votesForStoryteller === totalVoters) {
        // Nobody or everybody found it - storyteller gets 0, everyone else gets 2
        players.forEach((p) => {
            if (p.id !== storytellerId) {
                playerPoints[p.id] += 2;
            }
        });
    } else {
        // Some found it - storyteller gets 3, correct guessers get 3
        playerPoints[storytellerId] = 3;

        votes.forEach((vote) => {
            if (vote.cardId === storytellerCardId) {
                playerPoints[vote.playerId] += 3;
            }
        });
    }

    // Bonus points for votes on your card (if not storyteller)
    round.submissions.forEach((submission) => {
        if (!submission.isStoryteller) {
            const votesOnThisCard = votes.filter((v) => v.cardId === submission.cardId).length;
            playerPoints[submission.playerId] += votesOnThisCard;
        }
    });

    // Update player scores
    for (const [playerId, points] of Object.entries(playerPoints)) {
        await tx.player.update({
            where: { id: playerId },
            data: { score: { increment: points } },
        });
    }
}
