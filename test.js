const { VotingBlockchain, Vote } = require('./server');

async function testBlockchainSystem() {
    console.log('🧪 Testing Blockchain E-Voting System...\n');
    
    const blockchain = new VotingBlockchain();
    
    // Test 1: Register voters
    console.log('1️⃣  Testing Voter Registration:');
    try {
        blockchain.registerVoter('TEST001', {
            name: 'Test User 1',
            email: 'test1@example.com',
            age: 25
        });
        console.log('✅ Voter registration successful');
    } catch (error) {
        console.log('❌ Voter registration failed:', error.message);
    }
    
    // Test 2: Register candidates
    console.log('\n2️⃣  Testing Candidate Registration:');
    try {
        blockchain.registerCandidate('CTEST001', {
            name: 'Test Candidate',
            party: 'Test Party',
            manifesto: 'Test manifesto'
        });
        console.log('✅ Candidate registration successful');
    } catch (error) {
        console.log('❌ Candidate registration failed:', error.message);
    }
    
    // Test 3: Start voting
    console.log('\n3️⃣  Testing Voting Process:');
    try {
        blockchain.startVoting(5); // 5 minutes
        console.log('✅ Voting started successfully');
        
        // Cast a vote
        const voteResult = blockchain.castVote('TEST001', 'CTEST001');
        console.log('✅ Vote cast successfully:', voteResult.voteHash.substring(0, 10) + '...');
        
    } catch (error) {
        console.log('❌ Voting failed:', error.message);
    }
    
    // Test 4: Mine votes
    console.log('\n4️⃣  Testing Block Mining:');
    try {
        blockchain.minePendingVotes();
        console.log('✅ Block mined successfully');
    } catch (error) {
        console.log('❌ Mining failed:', error.message);
    }
    
    // Test 5: Validate blockchain
    console.log('\n5️⃣  Testing Blockchain Validation:');
    const isValid = blockchain.isChainValid();
    console.log(`${isValid ? '✅' : '❌'} Blockchain is ${isValid ? 'valid' : 'invalid'}`);
    
    // Test 6: Get results
    console.log('\n6️⃣  Testing Results Retrieval:');
    const results = blockchain.getVotingResults();
    console.log('📊 Results:', {
        totalVotes: results.totalVotes,
        candidatesCount: results.results.length
    });
    
    console.log('\n🎉 All tests completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
    testBlockchainSystem();
}