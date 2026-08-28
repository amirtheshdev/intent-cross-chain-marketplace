const BASE_URL = 'http://localhost:4000';

async function request(path: string, method: string = 'GET', body?: any) {
  const url = `${BASE_URL}${path}`;
  console.log(`\n--------------------------------------------------`);
  console.log(`>> REQUEST: ${method} ${url}`);
  if (body) {
    console.log(`>> BODY:`, JSON.stringify(body, null, 2));
  }

  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(url, options);
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }

    console.log(`<< RESPONSE STATUS: ${res.status} ${res.statusText}`);
    console.log(`<< RESPONSE BODY:`, JSON.stringify(json, null, 2));
    return { status: res.status, body: json };
  } catch (err: any) {
    console.error(`<< REQUEST ERROR:`, err.message);
    throw err;
  }
}

async function verifyAll() {
  console.log('==================================================');
  console.log('       STARTING E2E STEP-BY-STEP VERIFICATION      ');
  console.log('==================================================');

  // 1. Test GET /health
  console.log('\n--- 1. Testing GET /health ---');
  await request('/health');

  // 2. Reset the demo data
  console.log('\n--- 2. Resetting Demo Data ---');
  const resetRes = await request('/api/demo/reset', 'POST');
  const demoIntentId = resetRes.body.intents[0].id;

  // 3. Verify Solver Discovery
  console.log('\n--- 3. Verifying Solver Discovery ---');
  await request(`/api/solvers/eligible/${demoIntentId}`);

  // 4. Verify Multiple Solver Bids
  console.log('\n--- 4. Verifying Multiple Solver Bids ---');
  await request(`/api/solvers/intent/${demoIntentId}`);

  // 5. Run the Auction & Verify Winner
  console.log('\n--- 5. Running the Auction ---');
  const auctionRes = await request(`/api/solvers/auction/${demoIntentId}`, 'POST');
  const winnerBidId = auctionRes.body.winner.id;
  const winnerSolverId = auctionRes.body.winner.solverId;

  // 6. Start Execution
  console.log('\n--- 6. Starting Execution ---');
  const startRes = await request(`/api/executions/${demoIntentId}/start`, 'POST');
  const executionId = startRes.body.id;

  // 7. Simulate Successful Fulfillment
  console.log('\n--- 7. Simulating Successful Fulfillment (delivering 1996 USDC) ---');
  await request(`/api/executions/${executionId}/fulfill`, 'POST', { actualDeliveredAmount: 1996 });

  // 8. Verify Fulfillment & Release Settlement
  console.log('\n--- 8. Verifying Fulfillment (Happy Path) ---');
  await request(`/api/executions/${executionId}/verify`, 'POST');

  // 9. Reset Demo Data for Failure Flow
  console.log('\n--- 9. Resetting Demo Data for Failure Flow ---');
  const resetRes2 = await request('/api/demo/reset', 'POST');
  const intentId2 = resetRes2.body.intents[0].id;

  // 10. Run Auction again
  console.log('\n--- 10. Running Auction for Failure Flow ---');
  const auctionRes2 = await request(`/api/solvers/auction/${intentId2}`, 'POST');

  // 11. Start Execution again
  console.log('\n--- 11. Starting Execution for Failure Flow ---');
  const startRes2 = await request(`/api/executions/${intentId2}/start`, 'POST');
  const executionId2 = startRes2.body.id;

  // 12. Simulate Malicious Under-delivery
  console.log('\n--- 12. Simulating Malicious Under-delivery (delivering 1900 USDC < min 1980 USDC) ---');
  await request(`/api/executions/${executionId2}/fulfill`, 'POST', { actualDeliveredAmount: 1900 });

  // 13. Verify Settlement is Blocked & Solver Penalized
  console.log('\n--- 13. Verifying Under-delivery & Checking Penalties ---');
  await request(`/api/executions/${executionId2}/verify`, 'POST');

  // 14. Verify Reassignment to the Next Valid Solver
  console.log('\n--- 14. Running Reassignment ---');
  const reassignRes = await request(`/api/executions/${executionId2}/reassign`, 'POST');
  const nextExecutionId = reassignRes.body.newExecution.id;

  // 15. Verify Fulfilling next solver
  console.log('\n--- 15. Simulating Fulfilling Reassigned Execution (Alpha delivers 1990 USDC) ---');
  await request(`/api/executions/${nextExecutionId}/fulfill`, 'POST', { actualDeliveredAmount: 1990 });

  // 16. Verify Reassigned Solver
  console.log('\n--- 16. Verifying Reassigned Solver ---');
  await request(`/api/executions/${nextExecutionId}/verify`, 'POST');

  console.log('\n==================================================');
  console.log('       E2E STEP-BY-STEP VERIFICATION COMPLETE      ');
  console.log('==================================================');
}

verifyAll().catch(console.error);
