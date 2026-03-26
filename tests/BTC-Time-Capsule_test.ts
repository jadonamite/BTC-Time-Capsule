import { Clarinet, Tx, Chain, Account, types } from 'https://deno.land/x/clarinet@v0.31.0/index.ts';
import { assertEquals } from 'https://deno.land/std@0.90.0/testing/asserts.ts';

Clarinet.test({
    name: "Ensure that assets are locked and cannot be withdrawn before the unlock height",
    async fn(chain: Chain, accounts: Map<string, Account>) {
        const user = accounts.get("wallet_1")!;
        const unlockHeight = 100;
        const depositAmount = 5000;

        // Block 1: Lock the 'Time Capsule'
        let block = chain.mineBlock([
            Tx.contractCall(
                "btc-time-capsule",
                "create-capsule",
                [types.uint(depositAmount), types.uint(unlockHeight)],
                user.address
            )
        ]);

        // Verify capsule creation success
        assertEquals(block.receipts.length, 1);
        block.receipts[0].result.expectOk().expectBool(true);

        // Block 2: Attempt early withdrawal (should fail)
        // Current height is 2, unlockHeight is 100
        block = chain.mineBlock([
            Tx.contractCall(
                "btc-time-capsule",
                "withdraw",
                [],
                user.address
            )
        ]);

        // Assert error for early withdrawal (e.g., err u403 'still-locked')
        assertEquals(block.receipts.length, 1);
        block.receipts[0].result.expectErr().expectUint(403);

        // Advance the chain to the unlock height
        chain.mineEmptyBlockUntil(unlockHeight + 1);

        // Block 3: Attempt withdrawal after time-lock expires
        block = chain.mineBlock([
            Tx.contractCall(
                "btc-time-capsule",
                "withdraw",
                [],
                user.address
            )
        ]);

        // Assert successful withdrawal
        block.receipts[0].result.expectOk().expectBool(true);
    },
});
