const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getSubmittedCards } = require('../src/lib/submittedCards.ts');

const submissions = ['a', 'b', 'c'].map(id => ({
    cardId: id, card: { imageUrl: '/' + id }, playerId: 'owner-' + id,
}));
const badges = { voter: { username: 'Player', initial: 'P', color: 'blue' } };
const round = { id: 'round1', submissions, votes: [{ cardId: 'a', playerId: 'voter' }] };

test('submitted cards stay hidden while players choose from their hands', () => {
    for (const phase of ['STORYTELLER_TURN', 'PLAYER_SUBMISSION']) {
        assert.deepEqual(getSubmittedCards({ ...round, phase }, badges), []);
    }
});

test('a new vote changes nothing on the public ballot', () => {
    const ballot = getSubmittedCards({ ...round, phase: 'VOTING' }, badges);
    assert.equal(ballot.length, 3);
    for (const card of ballot) assert.deepEqual(Object.keys(card).sort(), ['id', 'imageUrl']);
    assert.deepEqual(ballot, getSubmittedCards({
        ...round, phase: 'VOTING', votes: [], submissions: [...submissions].reverse(),
    }, badges));
});

test('results reveal the owner and voters on the correct card', () => {
    const cards = getSubmittedCards({ ...round, phase: 'RESULTS' }, badges);
    const chosen = cards.find(card => card.id === 'a');
    assert.equal(chosen.submitterId, 'owner-a');
    assert.deepEqual(chosen.votes, [{ playerId: 'voter', ...badges.voter }]);
    assert.deepEqual(cards.find(card => card.id === 'b').votes, []);
});
