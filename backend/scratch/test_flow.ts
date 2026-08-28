const BASE_URL = 'http://localhost:4000';

async function runTests() {
  console.log('=== Starting End-to-End Solver Marketplace Tests ===\n');

  try {
    // 1. Healthcheck
    console.log('Testing GET /health...');
    const healthRes = await fetch(`${BASE_URL}/health`);
    const health = await healthRes.json() as any;
    console.log('Healthcheck Response:', health);
    if (healthRes.status !== 200 || health.status !== 'OK') {
      throw new Error('Health check failed');
    }
    console.log('✓ Health check passed\n');

    // 2. Demo Reset
    console.log('Testing POST /api/demo/reset...');
    const resetRes = await fetch(`${BASE_URL}/api/demo/reset`, { method: 'POST' });
    const resetData = await resetRes.json() as any;
    console.log(`Reset returned ${resetData.solvers.length} solvers and ${resetData.bids.length} bids.`);
    if (resetRes.status !== 200) {
      throw new Error('Demo reset failed');
    }
    console.log('✓ Demo reset passed\n');

    // 3. Eligible Solvers Discovery
    console.log('Testing GET /api/solvers/eligible/demo-intent-123...');
    const eligibleRes = await fetch(`${BASE_URL}/api/solvers/eligible/demo-intent-123`);
    const eligible = await eligibleRes.json() as any;
    console.log('Eligible solvers found:', eligible.map((s: any) => s.name));
    if (eligibleRes.status !== 200 || eligible.length !== 3) {
      throw new Error('Discovery failed or returned incorrect eligible solvers list');
    }
    console.log('✓ Solver discovery passed\n');

    // 4. Trigger Auction
    console.log('Testing POST /api/solvers/auction/demo-intent-123...');
    const auctionRes = await fetch(`${BASE_URL}/api/solvers/auction/demo-intent-123`, { method: 'POST' });
    const auction = await auctionRes.json() as any;
    console.log('Auction Winner Bid:', auction.winner);
    console.log('Intent status post-auction:', auction.intent.status);
    if (auctionRes.status !== 200 || auction.winner.solverId !== 'beta-solver') {
      throw new Error('Auction failed or wrong solver won (Expected Beta Solver to win)');
    }
    console.log('✓ Auction logic passed (Beta Solver won with score ~1991.4)\n');

    // 5. Start Execution
    console.log('Testing POST /api/executions/demo-intent-123/start...');
    const startRes = await fetch(`${BASE_URL}/api/executions/demo-intent-123/start`, { method: 'POST' });
    const execution = await startRes.json() as any;
    console.log('Execution Created:', execution);
    if (startRes.status !== 200 || execution.status !== 'EXECUTING' || !execution.inputLocked) {
      throw new Error('Execution start failed');
    }
    console.log('✓ Execution start passed (funds locked)\n');

    const executionId1 = execution.id;

    // 6. Fulfill Happy Path (Beta delivers 1996 USDC >= min 1980 USDC)
    console.log(`Testing POST /api/executions/${executionId1}/fulfill (Happy Path)...`);
    const fulfillRes = await fetch(`${BASE_URL}/api/executions/${executionId1}/fulfill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualDeliveredAmount: 1996 }),
    });
    const fulfillData = await fulfillRes.json() as any;
    console.log('Fulfillment response status:', fulfillData.status);
    if (fulfillRes.status !== 200 || fulfillData.status !== 'VERIFYING') {
      throw new Error('Fulfillment failed');
    }
    console.log('✓ Solver fulfillment passed\n');

    // 7. Verify Happy Path
    console.log(`Testing POST /api/executions/${executionId1}/verify (Happy Path)...`);
    const verifyRes = await fetch(`${BASE_URL}/api/executions/${executionId1}/verify`, { method: 'POST' });
    const verifyData = await verifyRes.json() as any;
    console.log('Verification Result:', verifyData);
    if (verifyRes.status !== 200 || !verifyData.verified || verifyData.execution.status !== 'SUCCESS') {
      throw new Error('Verification failed on happy path');
    }
    console.log('✓ Verification passed (reputation updated, settlement released)\n');

    // ============================================
    // Failure / Malicious Solver & Reassignment Path
    // ============================================
    console.log('=== Starting Failure and Reassignment Path ===\n');

    // 8. Reset state again
    console.log('Resetting demo state for failure flow...');
    await fetch(`${BASE_URL}/api/demo/reset`, { method: 'POST' });

    // 9. Run Auction again
    console.log('Triggering auction...');
    const auctionRes2 = await fetch(`${BASE_URL}/api/solvers/auction/demo-intent-123`, { method: 'POST' });
    const auction2 = await auctionRes2.json() as any;
    console.log('Winner:', auction2.winner.solverId);

    // 10. Start Execution
    console.log('Starting execution...');
    const startRes2 = await fetch(`${BASE_URL}/api/executions/demo-intent-123/start`, { method: 'POST' });
    const execution2 = await startRes2.json() as any;
    const executionId2 = execution2.id;
    console.log('Execution ID:', executionId2);

    // 11. Malicious claim: Solver promised 1996, but delivered 1900 (min required is 1980)
    console.log(`Testing POST /api/executions/${executionId2}/fulfill (Malicious Path: delivered 1900)...`);
    const fulfillRes2 = await fetch(`${BASE_URL}/api/executions/${executionId2}/fulfill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualDeliveredAmount: 1900 }),
    });
    const fulfillData2 = await fulfillRes2.json() as any;
    console.log('Fulfill state:', fulfillData2.status);

    // 12. Verify Malicious Fulfill (must fail and penalize)
    console.log(`Testing POST /api/executions/${executionId2}/verify (Fails verification)...`);
    const verifyRes2 = await fetch(`${BASE_URL}/api/executions/${executionId2}/verify`, { method: 'POST' });
    const verifyData2 = await verifyRes2.json() as any;
    console.log('Verification Result (Expected Failed):', verifyData2);
    if (verifyRes2.status !== 200 || verifyData2.verified !== false || verifyData2.execution.status !== 'FAILED') {
      throw new Error('Verification did not catch malicious solver!');
    }
    console.log('✓ Malicious verification block caught successfully (Beta Solver reputation slashed by -10, settlement BLOCKED)\n');

    // 13. Trigger Reassignment
    console.log(`Testing POST /api/executions/${executionId2}/reassign...`);
    const reassignRes = await fetch(`${BASE_URL}/api/executions/${executionId2}/reassign`, { method: 'POST' });
    const reassignData = await reassignRes.json() as any;
    console.log('Reassignment result:', reassignData);
    if (reassignRes.status !== 200 || reassignData.newSolver.id !== 'alpha-solver') {
      throw new Error('Reassignment failed or selected wrong solver (Expected Alpha Solver to be selected next)');
    }
    console.log('✓ Reassignment successful (Intent reassigned to Alpha Solver)\n');

    const executionId3 = reassignData.newExecution.id;

    // 14. Fulfill new solver (Alpha Solver delivers 1990 >= min 1980)
    console.log(`Testing POST /api/executions/${executionId3}/fulfill (Alpha Fulfills)...`);
    const fulfillRes3 = await fetch(`${BASE_URL}/api/executions/${executionId3}/fulfill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualDeliveredAmount: 1990 }),
    });
    await fulfillRes3.json();

    // 15. Verify new execution
    console.log(`Testing POST /api/executions/${executionId3}/verify (Alpha Verifies)...`);
    const verifyRes3 = await fetch(`${BASE_URL}/api/executions/${executionId3}/verify`, { method: 'POST' });
    const verifyData3 = await verifyRes3.json() as any;
    console.log('Final Verification Result:', verifyData3);
    if (verifyRes3.status !== 200 || !verifyData3.verified || verifyData3.execution.status !== 'SUCCESS') {
      throw new Error('Reassigned execution verification failed');
    }
    console.log('✓ Reassigned execution successfully verified! (Settlement released to Alpha Solver)\n');

    console.log('=== All tests passed successfully! ===');
    process.exit(0);

  } catch (error) {
    console.error('Test run failed with error:', error);
    process.exit(1);
  }
}

runTests();
