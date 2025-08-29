// ===== MULTI-ELECTION BLOCKCHAIN VOTING PLATFORM =====
// Advanced version supporting multiple simultaneous elections

const crypto = require('crypto');
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');

// ===== ENHANCED BLOCKCHAIN CLASSES =====

class Block {
    constructor(index, timestamp, data, previousHash = '') {
        this.index = index;
        this.timestamp = timestamp;
        this.data = data;
        this.previousHash = previousHash;
        this.nonce = 0;
        this.hash = this.calculateHash();
    }

    calculateHash() {
        return crypto
            .createHash('sha256')
            .update(this.index + this.previousHash + this.timestamp + JSON.stringify(this.data) + this.nonce)
            .digest('hex');
    }

    mineBlock(difficulty) {
        const target = Array(difficulty + 1).join('0');
        while (this.hash.substring(0, difficulty) !== target) {
            this.nonce++;
            this.hash = this.calculateHash();
        }
        console.log(`Block mined: ${this.hash}`);
    }
}

class Vote {
    constructor(voterId, candidateId, electionId, timestamp = Date.now()) {
        this.voterId = this.hashVoterId(voterId);
        this.candidateId = candidateId;
        this.electionId = electionId; // NEW: Track which election this vote belongs to
        this.timestamp = timestamp;
        this.signature = this.generateSignature();
    }

    hashVoterId(voterId) {
        return crypto.createHash('sha256').update(voterId).digest('hex');
    }

    generateSignature() {
        return crypto
            .createHash('sha256')
            .update(this.voterId + this.candidateId + this.electionId + this.timestamp)
            .digest('hex');
    }
}

// NEW: Election Management Class
class Election {
    constructor(electionId, title, description, organizerId) {
        this.electionId = electionId;
        this.title = title;
        this.description = description;
        this.organizerId = organizerId;
        this.candidates = new Map();
        this.eligibleVoters = new Set(); // Who can vote in THIS election
        this.votedVoters = new Set(); // Who has voted in THIS election
        this.isActive = false;
        this.startTime = null;
        this.endTime = null;
        this.createdAt = Date.now();
        this.settings = {
            allowPublicVoting: false, // Anyone can vote
            requireRegistration: true, // Must register to vote
            anonymous: true, // Hide voter identity
            maxVotesPerVoter: 1 // Allow multiple votes per voter
        };
    }

    addCandidate(candidateId, candidateData) {
        if (this.candidates.has(candidateId)) {
            throw new Error('Candidate already registered for this election');
        }
        this.candidates.set(candidateId, {
            ...candidateData,
            electionId: this.electionId,
            registrationTime: Date.now()
        });
    }

    addEligibleVoter(voterId) {
        this.eligibleVoters.add(voterId);
    }

    canVoterParticipate(voterId) {
        // Check if voter is eligible for THIS specific election
        if (this.settings.allowPublicVoting) return true;
        return this.eligibleVoters.has(voterId);
    }

    hasVoterVoted(voterId) {
        const hashedVoterId = crypto.createHash('sha256').update(voterId).digest('hex');
        return this.votedVoters.has(hashedVoterId);
    }

    markVoterAsVoted(voterId) {
        const hashedVoterId = crypto.createHash('sha256').update(voterId).digest('hex');
        this.votedVoters.add(hashedVoterId);
    }
}

class MultiElectionBlockchain {
    constructor() {
        this.chain = [this.createGenesisBlock()];
        this.difficulty = 2;
        this.pendingVotes = [];
        this.miningReward = 100;
        
        // Global user management
        this.voters = new Map(); // Global voter registry
        this.organizations = new Map(); // Who can create elections
        
        // Election management
        this.elections = new Map(); // All elections
        this.activeElections = new Set(); // Currently running elections
        
        this.init();
    }

    init() {
        // Register demo organization
        this.registerOrganization('ORG001', {
            name: 'Democratic Council',
            email: 'admin@democratic-council.org',
            type: 'government',
            verified: true
        });

        // Register demo voters globally
        this.registerVoter('V001', {
            name: 'John Doe',
            email: 'john@example.com',
            age: 25,
            verified: true
        });

        this.registerVoter('V002', {
            name: 'Jane Smith',
            email: 'jane@example.com',
            age: 32,
            verified: true
        });
    }

    createGenesisBlock() {
        return new Block(0, Date.now(), 'Multi-Election Genesis Block', '0');
    }

    getLatestBlock() {
        return this.chain[this.chain.length - 1];
    }

    // ===== ORGANIZATION MANAGEMENT =====
    registerOrganization(orgId, orgData) {
        if (this.organizations.has(orgId)) {
            throw new Error('Organization already registered');
        }
        
        this.organizations.set(orgId, {
            ...orgData,
            orgId,
            registrationTime: Date.now(),
            electionsCreated: 0
        });
        
        return { success: true, orgId };
    }

    // ===== VOTER MANAGEMENT (Global) =====
    registerVoter(voterId, voterData) {
        if (this.voters.has(voterId)) {
            throw new Error('Voter already registered globally');
        }
        
        const hashedId = crypto.createHash('sha256').update(voterId).digest('hex');
        this.voters.set(voterId, {
            ...voterData,
            hashedId,
            registrationTime: Date.now(),
            electionsParticipated: []
        });
        
        return { success: true, hashedId };
    }

    // ===== ELECTION MANAGEMENT =====
    createElection(electionId, electionData, organizerId) {
        if (!this.organizations.has(organizerId)) {
            throw new Error('Organization not authorized to create elections');
        }

        if (this.elections.has(electionId)) {
            throw new Error('Election ID already exists');
        }

        const election = new Election(
            electionId,
            electionData.title,
            electionData.description,
            organizerId
        );

        // Apply custom settings if provided
        if (electionData.settings) {
            Object.assign(election.settings, electionData.settings);
        }

        this.elections.set(electionId, election);
        
        // Update organization stats
        const org = this.organizations.get(organizerId);
        org.electionsCreated++;

        return { success: true, electionId, election };
    }

    addCandidateToElection(electionId, candidateId, candidateData) {
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        election.addCandidate(candidateId, candidateData);
        return { success: true, electionId, candidateId };
    }

    registerVoterForElection(electionId, voterId) {
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        if (!this.voters.has(voterId)) {
            throw new Error('Voter not registered globally');
        }

        election.addEligibleVoter(voterId);
        return { success: true, electionId, voterId };
    }

    startElection(electionId, durationInMinutes = 60) {
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        if (election.isActive) {
            throw new Error('Election is already active');
        }

        election.isActive = true;
        election.startTime = Date.now();
        election.endTime = election.startTime + (durationInMinutes * 60 * 1000);
        this.activeElections.add(electionId);

        return {
            success: true,
            electionId,
            startTime: new Date(election.startTime),
            endTime: new Date(election.endTime)
        };
    }

    endElection(electionId) {
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        election.isActive = false;
        this.activeElections.delete(electionId);
        
        // Mine any pending votes for this election
        this.minePendingVotesForElection(electionId);

        return { success: true, electionId, endTime: Date.now() };
    }

    // ===== VOTING PROCESS =====
    castVote(voterId, candidateId, electionId) {
        // Check if election exists and is active
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        if (!election.isActive) {
            throw new Error('Election is not active');
        }

        // Check if voter is registered globally
        if (!this.voters.has(voterId)) {
            throw new Error('Voter not registered globally');
        }

        // Check if voter is eligible for THIS election
        if (!election.canVoterParticipate(voterId)) {
            throw new Error('Voter not eligible for this election');
        }

        // Check if candidate exists in THIS election
        if (!election.candidates.has(candidateId)) {
            throw new Error('Candidate not found in this election');
        }

        // Check if voter has already voted in THIS election
        if (election.hasVoterVoted(voterId)) {
            throw new Error('Voter has already voted in this election');
        }

        // Create and record vote
        const vote = new Vote(voterId, candidateId, electionId);
        this.pendingVotes.push(vote);
        election.markVoterAsVoted(voterId);

        // Update voter's participation history
        const voter = this.voters.get(voterId);
        voter.electionsParticipated.push({
            electionId,
            timestamp: vote.timestamp,
            voteHash: vote.signature
        });

        return {
            success: true,
            voteHash: vote.signature,
            timestamp: vote.timestamp,
            electionId
        };
    }

    // ===== MINING OPERATIONS =====
    minePendingVotesForElection(electionId) {
        const electionVotes = this.pendingVotes.filter(vote => vote.electionId === electionId);
        
        if (electionVotes.length === 0) {
            console.log(`No pending votes for election ${electionId}`);
            return;
        }

        const block = new Block(
            this.chain.length,
            Date.now(),
            {
                type: 'election_votes',
                electionId: electionId,
                votes: electionVotes,
                totalVotes: electionVotes.length
            },
            this.getLatestBlock().hash
        );

        block.mineBlock(this.difficulty);
        this.chain.push(block);
        
        // Remove mined votes from pending
        this.pendingVotes = this.pendingVotes.filter(vote => vote.electionId !== electionId);
        
        console.log(`Block mined for election ${electionId} with ${electionVotes.length} votes`);
    }

    minePendingVotes() {
        if (this.pendingVotes.length === 0) {
            console.log('No pending votes to mine');
            return;
        }

        const block = new Block(
            this.chain.length,
            Date.now(),
            {
                type: 'mixed_votes',
                votes: [...this.pendingVotes],
                totalVotes: this.pendingVotes.length
            },
            this.getLatestBlock().hash
        );

        block.mineBlock(this.difficulty);
        this.chain.push(block);
        this.pendingVotes = [];
        
        console.log(`Block successfully mined with ${block.data.totalVotes} votes`);
    }

    // ===== RESULTS AND ANALYTICS =====
    getElectionResults(electionId) {
        const election = this.elections.get(electionId);
        if (!election) {
            throw new Error('Election not found');
        }

        const results = new Map();
        
        // Initialize candidate vote counts
        election.candidates.forEach((candidate, id) => {
            results.set(id, {
                candidate: candidate,
                votes: 0,
                percentage: 0
            });
        });

        // Count votes from blockchain for this specific election
        let totalVotes = 0;
        this.chain.forEach(block => {
            if (block.data.type === 'election_votes' && block.data.electionId === electionId) {
                block.data.votes.forEach(vote => {
                    if (results.has(vote.candidateId)) {
                        results.get(vote.candidateId).votes++;
                        totalVotes++;
                    }
                });
            } else if (block.data.type === 'mixed_votes') {
                block.data.votes.forEach(vote => {
                    if (vote.electionId === electionId && results.has(vote.candidateId)) {
                        results.get(vote.candidateId).votes++;
                        totalVotes++;
                    }
                });
            }
        });

        // Calculate percentages
        results.forEach((result, candidateId) => {
            result.percentage = totalVotes > 0 ? ((result.votes / totalVotes) * 100).toFixed(2) : 0;
        });

        return {
            electionId,
            electionTitle: election.title,
            results: Array.from(results.entries()).map(([id, data]) => ({
                candidateId: id,
                ...data
            })),
            totalVotes,
            eligibleVoters: election.eligibleVoters.size,
            voterTurnout: election.eligibleVoters.size > 0 ? 
                ((election.votedVoters.size / election.eligibleVoters.size) * 100).toFixed(2) : 0,
            votingStatus: election.isActive ? 'active' : 'ended'
        };
    }

    getAllElections() {
        return Array.from(this.elections.entries()).map(([id, election]) => ({
            electionId: id,
            title: election.title,
            description: election.description,
            type: election.type,
            isActive: election.isActive,
            candidatesCount: election.candidates.size,
            eligibleVoters: election.eligibleVoters.size,
            votedCount: election.votedVoters.size,
            startTime: election.startTime,
            endTime: election.endTime,
            createdAt: election.createdAt
        }));
    }

    getPlatformStats() {
        return {
            totalElections: this.elections.size,
            activeElections: this.activeElections.size,
            totalVoters: this.voters.size,
            totalOrganizations: this.organizations.size,
            totalBlocks: this.chain.length,
            pendingVotes: this.pendingVotes.length,
            chainValid: this.isChainValid()
        };
    }

    // ===== BLOCKCHAIN VALIDATION =====
    isChainValid() {
        for (let i = 1; i < this.chain.length; i++) {
            const currentBlock = this.chain[i];
            const previousBlock = this.chain[i - 1];

            if (currentBlock.hash !== currentBlock.calculateHash()) {
                return false;
            }

            if (currentBlock.previousHash !== previousBlock.hash) {
                return false;
            }
        }
        return true;
    }

    getFullChain() {
        return this.chain;
    }
}

// ===== EXPRESS API SETUP =====

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Initialize multi-election blockchain
const votingPlatform = new MultiElectionBlockchain();

// Create demo elections
votingPlatform.createElection('PRES2024', {
    title: 'Presidential Election 2024',
    description: 'Choose the next president',
    type: 'government',
    settings: { allowPublicVoting: false, requireRegistration: true }
}, 'ORG001');

votingPlatform.createElection('MAYOR2024', {
    title: 'Mayor Election 2024', 
    description: 'Choose the city mayor',
    type: 'government',
    settings: { allowPublicVoting: true, requireRegistration: false }
}, 'ORG001');

// Add candidates to different elections
votingPlatform.addCandidateToElection('PRES2024', 'P001', {
    name: 'Alice Johnson',
    party: 'Progressive Party',
    manifesto: 'Healthcare and education reform'
});

votingPlatform.addCandidateToElection('PRES2024', 'P002', {
    name: 'Bob Wilson',
    party: 'Conservative Party', 
    manifesto: 'Economic growth and security'
});

votingPlatform.addCandidateToElection('MAYOR2024', 'M001', {
    name: 'Carol Davis',
    party: 'Local Development',
    manifesto: 'Smart city initiatives'
});

// Register voters for specific elections
votingPlatform.registerVoterForElection('PRES2024', 'V001');
votingPlatform.registerVoterForElection('PRES2024', 'V002');

// ===== API ENDPOINTS =====

app.get('/api', (req, res) => {
    res.json({
        message: 'Multi-Election Blockchain Voting Platform',
        
        features: ['Multiple Elections', 'Organization Management', 'Voter Registration Per Election'],
        stats: votingPlatform.getPlatformStats()
    });
});

// Election Management
app.post('/api/create-election', (req, res) => {
    try {
        const { electionId, title, description, type, organizerId, settings } = req.body;
        const result = votingPlatform.createElection(electionId, 
            { title, description, type, settings }, organizerId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.get('/api/elections', (req, res) => {
    res.json(votingPlatform.getAllElections());
});

app.post('/api/elections/:electionId/candidates', (req, res) => {
    try {
        const { electionId } = req.params;
        const { candidateId, name, party, manifesto } = req.body;
        const result = votingPlatform.addCandidateToElection(electionId, candidateId, 
            { name, party, manifesto });
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/elections/:electionId/register-voter', (req, res) => {
    try {
        const { electionId } = req.params;
        const { voterId } = req.body;
        const result = votingPlatform.registerVoterForElection(electionId, voterId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/elections/:electionId/start', (req, res) => {
    try {
        const { electionId } = req.params;
        const { duration } = req.body;
        const result = votingPlatform.startElection(electionId, duration);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/elections/:electionId/end', (req, res) => {
    try {
        const { electionId } = req.params;
        const result = votingPlatform.endElection(electionId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Voting
app.post('/api/vote', (req, res) => {
    try {
        const { voterId, candidateId, electionId } = req.body;
        const result = votingPlatform.castVote(voterId, candidateId, electionId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Results
app.get('/api/elections/:electionId/results', (req, res) => {
    try {
        const { electionId } = req.params;
        const results = votingPlatform.getElectionResults(electionId);
        res.json(results);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

// Global operations
app.post('/api/register-voter', (req, res) => {
    try {
        const { voterId, name, email, age } = req.body;
        const result = votingPlatform.registerVoter(voterId, { name, email, age });
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.post('/api/register-organization', (req, res) => {
    try {
        const { orgId, name, email, type } = req.body;
        const result = votingPlatform.registerOrganization(orgId, { name, email, type });
        res.json(result);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.get('/api/organizations', (req, res) => {
    const orgs = Array.from(votingPlatform.organizations.entries()).map(([id, org]) => ({
        orgId: id,
        name: org.name,
        type: org.type
    }));
    res.json(orgs);
});

app.get('/api/stats', (req, res) => {
    res.json(votingPlatform.getPlatformStats());
});

app.post('/api/mine', (req, res) => {
    try {
        const { electionId } = req.body;
        if (electionId) {
            votingPlatform.minePendingVotesForElection(electionId);
        } else {
            votingPlatform.minePendingVotes();
        }
        res.json({ success: true, message: 'Votes mined successfully' });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.get('/api/blockchain', (req, res) => {
    res.json({
        chain: votingPlatform.getFullChain(),
        isValid: votingPlatform.isChainValid()
    });
});
app.get('/api/validate', (req, res) => {
    const isValid = votingPlatform.isChainValid();
    res.json({ 
        isValid, 
        message: isValid ? 'Blockchain is valid' : 'Blockchain integrity compromised'
    });
});

app.listen(PORT, () => {
    console.log(`\n Multi-Election Blockchain Platform Started!`);
    console.log(` Server: http://localhost:${PORT}`);
  
});

module.exports = { MultiElectionBlockchain, Election, Vote, Block };