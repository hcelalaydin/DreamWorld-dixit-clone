import { createHash } from 'node:crypto';

interface Round {
    id: string;
    phase: string;
    submissions: { cardId: string; playerId: string; card: { imageUrl: string } }[];
    votes: { cardId: string; playerId: string }[];
}

interface PlayerBadge {
    username: string;
    color: string;
    initial: string;
}

export function getSubmittedCards(round: Round | undefined, badges: Record<string, PlayerBadge>) {
    if (!round || !['VOTING', 'RESULTS'].includes(round.phase)) return [];

    // Keep the same order for every player and poll, independent of submission time.
    const order = (id: string) => createHash('md5').update(id + round.id).digest('hex');
    return [...round.submissions]
        .sort((a, b) => order(a.cardId).localeCompare(order(b.cardId)))
        .map(({ cardId, card, playerId }) => {
            const visibleCard = { id: cardId, imageUrl: card.imageUrl };
            if (round.phase === 'VOTING') return visibleCard;

            const votes = round.votes
                .filter(vote => vote.cardId === cardId)
                .map(vote => ({ playerId: vote.playerId, ...badges[vote.playerId] }));
            return { ...visibleCard, submitterId: playerId, votes };
        });
}
