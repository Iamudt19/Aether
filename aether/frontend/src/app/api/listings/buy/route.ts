import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { supabaseAdmin } from "@/lib/api-utils";

export async function POST(req: NextRequest) {
  try {
    const { txHash, tokenId, buyerAddress, userSessionId } = await req.json();

    if (!txHash || tokenId === undefined || !buyerAddress) {
      return NextResponse.json(
        { error: "txHash, tokenId, and buyerAddress are required" },
        { status: 400 }
      );
    }

    if (typeof txHash !== "string" || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      return NextResponse.json({ error: "Invalid transaction hash format" }, { status: 400 });
    }

    if (!ethers.isAddress(buyerAddress)) {
      return NextResponse.json({ error: "Invalid buyer wallet address" }, { status: 400 });
    }

    // Verify on-chain transaction exists (and didn't revert) unless explicitly bypassed for local demo
    if (process.env.BYPASS_ONCHAIN_VERIFY !== "true") {
      const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
      const provider = new ethers.JsonRpcProvider(rpcUrl);
      const [receipt, tx] = await Promise.all([
        provider.getTransactionReceipt(txHash).catch(() => null),
        provider.getTransaction(txHash).catch(() => null),
      ]);

      if (!receipt && !tx) {
        return NextResponse.json(
          { error: "Transaction not found on Ethereum Sepolia. Please confirm the transaction in your wallet." },
          { status: 400 }
        );
      }

      if (receipt && receipt.status === 0) {
        return NextResponse.json({ error: "On-chain transaction reverted." }, { status: 400 });
      }
    }

    console.log(`🛒 Recording purchase of Token #${tokenId} by ${buyerAddress} | Tx: ${txHash}`);

    // 1. Fetch the existing listing details to get species and credits
    const { data: listing, error: fetchError } = await supabaseAdmin
      .from("carbon_listings")
      .select("*")
      .eq("token_id", parseInt(tokenId))
      .limit(1)
      .single();

    if (fetchError || !listing) {
      return NextResponse.json({ error: "Carbon listing not found in database" }, { status: 404 });
    }

    // 2. Update status to 'sold' in carbon_listings
    const { error: updateError } = await supabaseAdmin
      .from("carbon_listings")
      .update({ status: "sold" })
      .eq("token_id", parseInt(tokenId));

    if (updateError) throw updateError;

    // 3. Record in carbon_purchases for the buyer
    const { error: purchaseError } = await supabaseAdmin.from("carbon_purchases").insert({
      payment_id: txHash,
      order_id: `token_id_${tokenId}`,
      amount_inr: listing.price_inr || listing.credits * 10,
      credits_kg: listing.credits,
      status: "captured",
      user_id: userSessionId || null,
      species: listing.species,
      created_at: new Date().toISOString(),
    });

    if (purchaseError) {
      console.warn("⚠️ Failed to insert purchase record in database:", purchaseError.message);
    }

    console.log(`✅ Trade confirmed in database. Token #${tokenId} marked as sold.`);
    return NextResponse.json({ success: true, tokenId, status: "sold" });
  } catch (err: unknown) {
    console.error("Error in /api/listings/buy:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
