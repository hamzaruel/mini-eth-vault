import { useEffect, useState } from "react";
import { formatEther, getAddress, isAddress, parseEther } from "viem";
import type { Address } from "viem";
import {
  useBalance,
  useConnect,
  useConnection,
  useDisconnect,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { sepolia } from "wagmi/chains";
import { learningTokenAbi, learningTokenAddress } from "./learningToken";
import { vaultAbi, vaultAddress } from "./vault";

type RecentTransaction = {
  hash: `0x${string}`;
  action: "Deposit" | "Withdraw" | "Transfer";
  amount: string;
  account: Address;
  status: "pending" | "confirmed" | "failed" | "unknown";
  createdAt: number;
};

const transactionStorageKey = "minivault:recent-transactions";

function getErrorMessage(error: Error | null | undefined): string | undefined {
  if (!error) return undefined;

  const message =
    "shortMessage" in error && typeof error.shortMessage === "string"
      ? error.shortMessage
      : error.message;
  const normalized = message.toLowerCase();

  if (normalized.includes("user rejected") || normalized.includes("user denied")) {
    return "Transaction cancelled in your wallet. Nothing was sent.";
  }
  if (normalized.includes("insufficient funds")) {
    return "Not enough Sepolia ETH for this amount and the network fee.";
  }
  if (normalized.includes("chain") || normalized.includes("network")) {
    return "Wallet network issue. Switch to Sepolia and try again.";
  }

  return message || "Something went wrong. Please try again.";
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <p className="error-note" role="alert">
      {message}
    </p>
  );
}

function parsePositiveEth(value: string): bigint | undefined {
  try {
    const amount = parseEther(value);
    return amount > 0n ? amount : undefined;
  } catch {
    return undefined;
  }
}

function readStoredTransactions(): RecentTransaction[] {
  try {
    const stored = window.localStorage.getItem(transactionStorageKey);
    if (!stored) return [];

    const transactions: unknown = JSON.parse(stored);
    if (!Array.isArray(transactions)) return [];

    return transactions
      .filter(
        (transaction): transaction is RecentTransaction =>
          typeof transaction === "object" &&
          transaction !== null &&
          typeof transaction.hash === "string" &&
          (transaction.action === "Deposit" ||
            transaction.action === "Withdraw" ||
            transaction.action === "Transfer") &&
          typeof transaction.amount === "string" &&
          typeof transaction.account === "string" &&
          (transaction.status === "pending" ||
            transaction.status === "confirmed" ||
            transaction.status === "failed" ||
            transaction.status === "unknown") &&
          typeof transaction.createdAt === "number",
      )
      .slice(0, 10)
      .map((transaction) =>
        transaction.status === "pending"
          ? { ...transaction, status: "unknown" }
          : transaction,
      );
  } catch {
    return [];
  }
}

function App() {
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [learnAmount, setLearnAmount] = useState("");
  const [learnRecipient, setLearnRecipient] = useState("");
  const [viewAddressInput, setViewAddressInput] = useState("");
  const [depositHash, setDepositHash] = useState<`0x${string}`>();
  const [withdrawHash, setWithdrawHash] = useState<`0x${string}`>();
  const [learnTransferHash, setLearnTransferHash] = useState<`0x${string}`>();
  const [recentTransactions, setRecentTransactions] =
    useState<RecentTransaction[]>(readStoredTransactions);

  const connection = useConnection();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const writeContract = useWriteContract();
  const withdrawContract = useWriteContract();
  const learnTransferContract = useWriteContract();
  const connectedAddress =
    connection.status === "connected" ? connection.address : undefined;
  const trimmedViewAddress = viewAddressInput.trim();
  const viewAddressIsValid = trimmedViewAddress.length === 0 || isAddress(trimmedViewAddress);
  const selectedAddress = trimmedViewAddress
    ? viewAddressIsValid
      ? getAddress(trimmedViewAddress)
      : undefined
    : connectedAddress;
  const isSepolia = connection.chainId === sepolia.id;
  const isViewingConnectedAddress = Boolean(
    connectedAddress &&
      selectedAddress &&
      connectedAddress.toLowerCase() === selectedAddress.toLowerCase(),
  );
  const canTransact = isSepolia && isViewingConnectedAddress;

  const walletBalance = useBalance({
    address: selectedAddress,
    chainId: sepolia.id,
    query: { enabled: Boolean(selectedAddress) },
  });
  const vaultBalance = useReadContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "balances",
    args: selectedAddress ? [selectedAddress] : undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(selectedAddress) },
  });
  const learnBalance = useReadContract({
    address: learningTokenAddress,
    abi: learningTokenAbi,
    functionName: "balanceOf",
    args: selectedAddress ? [selectedAddress] : undefined,
    chainId: sepolia.id,
    query: { enabled: Boolean(selectedAddress) },
  });
  const depositReceipt = useWaitForTransactionReceipt({
    chainId: sepolia.id,
    hash: depositHash,
    query: { enabled: Boolean(depositHash) },
  });
  const withdrawReceipt = useWaitForTransactionReceipt({
    chainId: sepolia.id,
    hash: withdrawHash,
    query: { enabled: Boolean(withdrawHash) },
  });
  const learnTransferReceipt = useWaitForTransactionReceipt({
    chainId: sepolia.id,
    hash: learnTransferHash,
    query: { enabled: Boolean(learnTransferHash) },
  });

  const parsedDepositAmount = parsePositiveEth(depositAmount);
  const parsedWithdrawAmount = parsePositiveEth(withdrawAmount);
  const parsedLearnAmount = parsePositiveEth(learnAmount);
  const trimmedLearnRecipient = learnRecipient.trim();
  const learnRecipientIsValid = isAddress(trimmedLearnRecipient);
  const normalizedLearnRecipient = learnRecipientIsValid
    ? getAddress(trimmedLearnRecipient)
    : undefined;
  const learnRecipientIsSelf = Boolean(
    normalizedLearnRecipient &&
      connectedAddress &&
      normalizedLearnRecipient.toLowerCase() === connectedAddress.toLowerCase(),
  );
  const depositError = getErrorMessage(writeContract.error ?? depositReceipt.error);
  const withdrawError = getErrorMessage(
    withdrawContract.error ?? withdrawReceipt.error,
  );
  const learnTransferError = getErrorMessage(
    learnTransferContract.error ?? learnTransferReceipt.error,
  );
  const connectError = getErrorMessage(connect.error);
  const disconnectError = getErrorMessage(disconnect.error);
  const visibleTransactions = selectedAddress
    ? recentTransactions.filter(
        (transaction) =>
          transaction.account.toLowerCase() === selectedAddress.toLowerCase(),
      )
    : recentTransactions;

  useEffect(() => {
    window.localStorage.setItem(
      transactionStorageKey,
      JSON.stringify(recentTransactions),
    );
  }, [recentTransactions]);

  useEffect(() => {
    if (depositHash && depositReceipt.isSuccess) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === depositHash
            ? { ...transaction, status: "confirmed" }
            : transaction,
        ),
      );
      setDepositAmount("");
      void walletBalance.refetch();
      void vaultBalance.refetch();
    } else if (depositHash && depositReceipt.error) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === depositHash
            ? { ...transaction, status: "failed" }
            : transaction,
        ),
      );
    }
  }, [
    depositHash,
    depositReceipt.error,
    depositReceipt.isSuccess,
    vaultBalance.refetch,
    walletBalance.refetch,
  ]);

  useEffect(() => {
    if (learnTransferHash && learnTransferReceipt.isSuccess) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === learnTransferHash
            ? { ...transaction, status: "confirmed" }
            : transaction,
        ),
      );
      setLearnAmount("");
      setLearnRecipient("");
      void learnBalance.refetch();
    } else if (learnTransferHash && learnTransferReceipt.error) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === learnTransferHash
            ? { ...transaction, status: "failed" }
            : transaction,
        ),
      );
    }
  }, [
    learnBalance.refetch,
    learnTransferHash,
    learnTransferReceipt.error,
    learnTransferReceipt.isSuccess,
  ]);

  useEffect(() => {
    if (withdrawHash && withdrawReceipt.isSuccess) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === withdrawHash
            ? { ...transaction, status: "confirmed" }
            : transaction,
        ),
      );
      setWithdrawAmount("");
      void walletBalance.refetch();
      void vaultBalance.refetch();
    } else if (withdrawHash && withdrawReceipt.error) {
      setRecentTransactions((current) =>
        current.map((transaction) =>
          transaction.hash === withdrawHash
            ? { ...transaction, status: "failed" }
            : transaction,
        ),
      );
    }
  }, [
    vaultBalance.refetch,
    walletBalance.refetch,
    withdrawHash,
    withdrawReceipt.error,
    withdrawReceipt.isSuccess,
  ]);

  function handleDeposit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsedDepositAmount || !canTransact || !connectedAddress) return;

    setDepositHash(undefined);
    writeContract.mutate(
      {
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "deposit",
        value: parsedDepositAmount,
        chainId: sepolia.id,
      },
      {
        onSuccess(hash) {
          setDepositHash(hash);
          const transaction: RecentTransaction = {
            hash,
            action: "Deposit",
            amount: formatEther(parsedDepositAmount),
            account: connectedAddress,
            status: "pending",
            createdAt: Date.now(),
          };
          setRecentTransactions((current) =>
            [transaction, ...current].slice(0, 10),
          );
        },
      },
    );
  }

  function handleWithdraw(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !parsedWithdrawAmount ||
      typeof vaultBalance.data !== "bigint" ||
      parsedWithdrawAmount > vaultBalance.data ||
      !canTransact ||
      !connectedAddress
    ) {
      return;
    }

    setWithdrawHash(undefined);
    withdrawContract.mutate(
      {
        address: vaultAddress,
        abi: vaultAbi,
        functionName: "withdraw",
        args: [parsedWithdrawAmount],
        chainId: sepolia.id,
      },
      {
        onSuccess(hash) {
          setWithdrawHash(hash);
          const transaction: RecentTransaction = {
            hash,
            action: "Withdraw",
            amount: formatEther(parsedWithdrawAmount),
            account: connectedAddress,
            status: "pending",
            createdAt: Date.now(),
          };
          setRecentTransactions((current) =>
            [transaction, ...current].slice(0, 10),
          );
        },
      },
    );
  }

  function handleLearnTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !parsedLearnAmount ||
      !normalizedLearnRecipient ||
      learnRecipientIsSelf ||
      typeof learnBalance.data !== "bigint" ||
      parsedLearnAmount > learnBalance.data ||
      !canTransact ||
      !connectedAddress
    ) {
      return;
    }

    setLearnTransferHash(undefined);
    learnTransferContract.mutate(
      {
        address: learningTokenAddress,
        abi: learningTokenAbi,
        functionName: "transfer",
        args: [normalizedLearnRecipient, parsedLearnAmount],
        chainId: sepolia.id,
      },
      {
        onSuccess(hash) {
          setLearnTransferHash(hash);
          const transaction: RecentTransaction = {
            hash,
            action: "Transfer",
            amount: formatEther(parsedLearnAmount),
            account: connectedAddress,
            status: "pending",
            createdAt: Date.now(),
          };
          setRecentTransactions((current) =>
            [transaction, ...current].slice(0, 10),
          );
        },
      },
    );
  }

  const shortAddress = connectedAddress
    ? `${connectedAddress.slice(0, 6)}…${connectedAddress.slice(-4)}`
    : undefined;
  const hasMetaMaskConnector = connect.connectors.some((connector) =>
    connector.name.toLowerCase().includes("metamask"),
  );
  const visibleConnectors = connect.connectors.filter(
    (connector) =>
      !(hasMetaMaskConnector && connector.name.toLowerCase() === "injected"),
  );

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="MiniVault home">
          <span className="brand-mark" aria-hidden="true">V</span>
          <span>mini<span className="brand-accent">vault</span></span>
        </a>
        <div className="topbar-right">
          <span className="network-pill"><span className="network-dot" /> Sepolia</span>
          {connection.status === "connected" ? (
            <button className="account-pill" type="button" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
              <span className="account-dot" />
              <span>{shortAddress}</span>
              <span className="account-action">{disconnect.isPending ? "Leaving…" : "Disconnect"}</span>
            </button>
          ) : (
            <button className="button button-primary top-connect" type="button" onClick={() => document.getElementById("connect-wallet")?.scrollIntoView({ behavior: "smooth", block: "center" })}>
              Connect wallet
            </button>
          )}
        </div>
      </header>

      <div className="page-content" id="top">
        <section className="welcome-row">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> Sepolia learning project</p>
            <h1>Your ETH,<br className="mobile-break" /> <span>in your hands.</span></h1>
            <p className="intro">A simple vault to practice depositing and withdrawing ETH on Sepolia.</p>
          </div>
          {connection.status !== "connected" && (
            <div className="connect-card" id="connect-wallet">
              <div>
                <strong>Start with your wallet</strong>
                <p>Connect MetaMask or another wallet to manage your vault.</p>
              </div>
              <div className="connector-list connect-actions" aria-label="Choose a wallet">
                {visibleConnectors.map((connector) => {
                  const walletName = connector.name.toLowerCase() === "injected" ? "Browser wallet" : connector.name;
                  return (
                  <button className="button button-primary" key={connector.uid} type="button" aria-label={`Connect with ${walletName}`} disabled={connect.isPending} onClick={() => connect.mutate({ connector })}>
                    {connect.isPending ? "Connecting…" : walletName}
                  </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {(connectError || disconnectError) && <ErrorNotice message={connectError ?? disconnectError ?? "Wallet connection failed."} />}
        {!import.meta.env.VITE_WALLETCONNECT_PROJECT_ID?.trim() && connection.status !== "connected" && (
          <p className="inline-hint">Mobile WalletConnect needs a project ID in frontend/.env.</p>
        )}

        <section className="balance-panel" aria-label="Vault overview">
          <div className="balance-main">
            <div className="section-kicker"><span className="live-dot" /> YOUR VAULT</div>
            <p className="balance-caption">Available to withdraw</p>
            <div className="balance-number">
              {selectedAddress && vaultBalance.isPending ? <span className="skeleton-text">Loading balance</span> : selectedAddress && typeof vaultBalance.data === "bigint" ? <>{Number(formatEther(vaultBalance.data)).toFixed(4)} <span>ETH</span></> : <>— <span>ETH</span></>}
            </div>
            <p className="balance-subtitle">{selectedAddress ? "Your recorded balance in MiniVault" : "Connect a wallet to see your vault balance"}</p>
          </div>
          <div className="balance-side">
            <div className="wallet-balance-row">
              <span className="balance-icon">◈</span>
              <div><span className="muted-label">Wallet balance</span><strong>{selectedAddress && walletBalance.isPending ? "Loading…" : selectedAddress && walletBalance.data ? `${Number(formatEther(walletBalance.data.value)).toFixed(4)} ETH` : "—"}</strong></div>
            </div>
            <div className="balance-divider" />
            <div className="wallet-balance-row">
              <span className="balance-icon network-icon">◎</span>
              <div><span className="muted-label">Connected network</span><strong>{connection.status === "connected" ? connection.chain?.name ?? "Unsupported network" : "Sepolia · read only"}</strong></div>
            </div>
            {connectedAddress && <p className="connected-address">{shortAddress} <span>· {connection.connector?.name ?? "Wallet"}</span></p>}
          </div>
        </section>

        {connection.status === "connected" && !isSepolia && (
          <div className="notice notice-warning" role="status"><span aria-hidden="true">!</span><p>Your wallet is on another network. Switch it to <strong>Sepolia</strong> before sending a transaction.</p></div>
        )}
        {selectedAddress && !isViewingConnectedAddress && (
          <div className="notice notice-warning" role="status"><span aria-hidden="true">i</span><p>You are viewing this address in read-only mode. Connect this same wallet on Sepolia to deposit or withdraw.</p></div>
        )}
        {selectedAddress && walletBalance.error && <ErrorNotice message={getErrorMessage(walletBalance.error) ?? "Wallet balance could not be loaded."} />}
        {selectedAddress && vaultBalance.error && <ErrorNotice message={getErrorMessage(vaultBalance.error) ?? "Vault balance could not be loaded."} />}
        {selectedAddress && learnBalance.error && <ErrorNotice message={getErrorMessage(learnBalance.error) ?? "LEARN balance could not be loaded."} />}

        <section className="token-panel" aria-labelledby="learn-token-heading">
          <div className="token-overview">
            <span className="token-mark" aria-hidden="true">L</span>
            <div className="token-info">
              <p className="card-label">ERC-20 TEST TOKEN · SEPOLIA</p>
              <h2 id="learn-token-heading">Learning Token <span>LEARN</span></h2>
              <p className="action-description">A practice token deployed for learning. It is separate from your ETH vault and has no real-world value.</p>
              <div className="token-balance">
                <span>{selectedAddress ? "Selected wallet balance" : "Connect a wallet to view LEARN"}</span>
                <strong>
                  {selectedAddress && learnBalance.isPending
                    ? "Loading…"
                    : selectedAddress && typeof learnBalance.data === "bigint"
                      ? `${Number(formatEther(learnBalance.data)).toLocaleString(undefined, { maximumFractionDigits: 4 })} LEARN`
                      : "—"}
                </strong>
              </div>
              <p className="token-address">Contract <code>{learningTokenAddress}</code></p>
            </div>
          </div>

          <form className="token-form" onSubmit={handleLearnTransfer}>
            <div className="token-form-heading">
              <p className="card-label">SEND TOKENS</p>
              <h3>Transfer LEARN</h3>
            </div>
            <label htmlFor="learn-recipient">Recipient address</label>
            <input
              id="learn-recipient"
              className="address-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="0x…"
              value={learnRecipient}
              onChange={(event) => setLearnRecipient(event.target.value)}
            />
            {trimmedLearnRecipient && !learnRecipientIsValid && (
              <ErrorNotice message="Enter a valid Ethereum wallet address." />
            )}
            {learnRecipientIsSelf && (
              <ErrorNotice message="Choose a different wallet address to send tokens." />
            )}
            <label htmlFor="learn-amount">Amount</label>
            <div className="amount-field">
              <input
                id="learn-amount"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                placeholder="0.00"
                value={learnAmount}
                onChange={(event) => setLearnAmount(event.target.value)}
                aria-describedby="learn-hint"
              />
              <span>LEARN</span>
            </div>
            <p className="field-hint" id="learn-hint">Sepolia ETH is needed for the network fee.</p>
            {learnAmount && !parsedLearnAmount && (
              <ErrorNotice message="Enter an amount greater than 0, with up to 18 decimal places." />
            )}
            {parsedLearnAmount && typeof learnBalance.data === "bigint" && parsedLearnAmount > learnBalance.data && (
              <ErrorNotice message="This is more than your LEARN balance." />
            )}
            <button
              className="button button-primary action-submit"
              type="submit"
              disabled={
                !parsedLearnAmount ||
                !normalizedLearnRecipient ||
                learnRecipientIsSelf ||
                typeof learnBalance.data !== "bigint" ||
                parsedLearnAmount > learnBalance.data ||
                !canTransact ||
                learnTransferContract.isPending ||
                (Boolean(learnTransferHash) && learnTransferReceipt.isPending)
              }
            >
              {learnTransferContract.isPending || (Boolean(learnTransferHash) && learnTransferReceipt.isPending)
                ? <><span className="spinner" /> Sending…</>
                : "Send LEARN"}
            </button>
            {learnTransferContract.isPending && <p className="pending-note" role="status">Confirm this token transfer in your wallet.</p>}
            {learnTransferHash && learnTransferReceipt.isPending && <p className="pending-note" role="status">Transfer sent. Waiting for Sepolia confirmation…</p>}
            {learnTransferError && <ErrorNotice message={learnTransferError} />}
            {learnTransferReceipt.isSuccess && <p className="success-note" role="status"><span>✓</span> LEARN transfer confirmed on Sepolia.</p>}
          </form>
        </section>

        <section className="action-grid" aria-label="Vault actions">
          <article className="action-card deposit-card" aria-labelledby="deposit-heading">
            <div className="action-heading">
              <span className="action-icon deposit-icon" aria-hidden="true">↓</span>
              <div><p className="card-label">ADD TO VAULT</p><h2 id="deposit-heading">Make a deposit</h2></div>
            </div>
            <p className="action-description">Move ETH from your connected wallet into your personal vault balance.</p>
            <form className="amount-form" onSubmit={handleDeposit}>
              <label htmlFor="deposit-amount">Amount</label>
              <div className="amount-field"><input id="deposit-amount" type="number" min="0" step="any" inputMode="decimal" placeholder="0.00" value={depositAmount} onChange={(event) => setDepositAmount(event.target.value)} aria-describedby="deposit-hint" /><span>ETH</span></div>
              <p className="field-hint" id="deposit-hint">Wallet: {selectedAddress && walletBalance.data ? `${Number(formatEther(walletBalance.data.value)).toFixed(4)} ETH` : "Connect to view balance"}</p>
              {depositAmount && !parsedDepositAmount && <ErrorNotice message="Enter an amount greater than 0, with up to 18 decimal places." />}
              <button className="button button-primary action-submit" type="submit" disabled={!parsedDepositAmount || !canTransact || writeContract.isPending || (Boolean(depositHash) && depositReceipt.isPending)}>
                {writeContract.isPending || (Boolean(depositHash) && depositReceipt.isPending) ? <><span className="spinner" /> Depositing…</> : "Deposit ETH"}
              </button>
            </form>
            {writeContract.isPending && <p className="pending-note" role="status">Confirm this deposit in your wallet.</p>}
            {depositHash && depositReceipt.isPending && <p className="pending-note" role="status">Transaction sent. Waiting for Sepolia confirmation…</p>}
            {depositError && <ErrorNotice message={depositError} />}
            {depositReceipt.isSuccess && <p className="success-note" role="status"><span>✓</span> Deposit confirmed on Sepolia.</p>}
          </article>

          <article className="action-card withdraw-card" aria-labelledby="withdraw-heading">
            <div className="action-heading">
              <span className="action-icon withdraw-icon" aria-hidden="true">↑</span>
              <div><p className="card-label">TAKE OUT</p><h2 id="withdraw-heading">Withdraw ETH</h2></div>
            </div>
            <p className="action-description">Send some or all of your recorded vault balance back to your wallet.</p>
            <form className="amount-form" onSubmit={handleWithdraw}>
              <label htmlFor="withdraw-amount">Amount</label>
              <div className="amount-field"><input id="withdraw-amount" type="number" min="0" step="any" inputMode="decimal" placeholder="0.00" value={withdrawAmount} onChange={(event) => setWithdrawAmount(event.target.value)} aria-describedby="withdraw-hint" /><span>ETH</span><button className="max-button" type="button" disabled={typeof vaultBalance.data !== "bigint" || !canTransact} onClick={() => { if (typeof vaultBalance.data === "bigint") setWithdrawAmount(formatEther(vaultBalance.data)); }}>MAX</button></div>
              <p className="field-hint" id="withdraw-hint">Vault: {typeof vaultBalance.data === "bigint" ? `${Number(formatEther(vaultBalance.data)).toFixed(4)} ETH` : "Connect to view balance"}</p>
              {withdrawAmount && !parsedWithdrawAmount && <ErrorNotice message="Enter an amount greater than 0, with up to 18 decimal places." />}
              {parsedWithdrawAmount && typeof vaultBalance.data === "bigint" && parsedWithdrawAmount > vaultBalance.data && <ErrorNotice message="This is more than your vault balance. Lower the amount or tap Max." />}
              <button className="button button-secondary action-submit" type="submit" disabled={!parsedWithdrawAmount || typeof vaultBalance.data !== "bigint" || parsedWithdrawAmount > vaultBalance.data || !canTransact || withdrawContract.isPending || (Boolean(withdrawHash) && withdrawReceipt.isPending)}>
                {withdrawContract.isPending || (Boolean(withdrawHash) && withdrawReceipt.isPending) ? <><span className="spinner" /> Withdrawing…</> : "Withdraw ETH"}
              </button>
            </form>
            {withdrawContract.isPending && <p className="pending-note" role="status">Confirm this withdrawal in your wallet.</p>}
            {withdrawHash && withdrawReceipt.isPending && <p className="pending-note" role="status">Transaction sent. Waiting for Sepolia confirmation…</p>}
            {withdrawError && <ErrorNotice message={withdrawError} />}
            {withdrawReceipt.isSuccess && <p className="success-note" role="status"><span>✓</span> Withdrawal confirmed on Sepolia.</p>}
          </article>
        </section>

        <section className="lower-grid">
          <article className="panel lookup-panel" aria-labelledby="view-address-heading">
            <div className="panel-heading"><div><p className="card-label">READ ONLY</p><h2 id="view-address-heading">Look up a wallet</h2></div><span className="panel-symbol" aria-hidden="true">⌕</span></div>
            <p className="action-description">Check another address's wallet and vault balances. Only its connected wallet can transact.</p>
            <label className="sr-only" htmlFor="view-address">Wallet address</label>
            <input id="view-address" className="address-input" type="text" autoComplete="off" spellCheck={false} placeholder={connectedAddress ?? "Paste a 0x wallet address"} value={viewAddressInput} onChange={(event) => setViewAddressInput(event.target.value)} />
            {trimmedViewAddress && !viewAddressIsValid && <ErrorNotice message="That address does not look valid. Check it and try again." />}
            {selectedAddress && <p className="lookup-result">Viewing <code>{selectedAddress}</code>{isViewingConnectedAddress ? " · connected wallet" : " · read only"}</p>}
          </article>
          <article className="panel activity-panel" aria-labelledby="transactions-heading">
            <div className="panel-heading"><div><p className="card-label">ON THIS DEVICE</p><h2 id="transactions-heading">Recent activity</h2></div><span className="activity-count">{visibleTransactions.length}</span></div>
            {visibleTransactions.length === 0 ? <div className="empty-state"><span aria-hidden="true">◷</span><p>Your ETH and LEARN activity will show here.</p></div> : (
              <ul className="transaction-list">{visibleTransactions.map((transaction) => <li className="transaction-item" key={transaction.hash}><div className="transaction-leading"><span className={`transaction-icon ${transaction.action.toLowerCase()}`} aria-hidden="true">{transaction.action === "Deposit" ? "↓" : transaction.action === "Withdraw" ? "↑" : "L"}</span><div className="transaction-summary"><strong>{transaction.action} <span>{transaction.amount} {transaction.action === "Transfer" ? "LEARN" : "ETH"}</span></strong><time dateTime={new Date(transaction.createdAt).toISOString()}>{new Date(transaction.createdAt).toLocaleString()}</time></div></div><span className={`transaction-status ${transaction.status}`}><span className="status-dot" />{transaction.status === "unknown" ? "Unknown" : transaction.status}</span><p className="transaction-hash">{transaction.hash}</p></li>)}</ul>
            )}
          </article>
        </section>

        <footer className="page-footer"><span>MiniVault · Sepolia testnet</span><span>Learning project. Test ETH has no real-world value.</span></footer>
      </div>
    </main>
  );
}

export default App;
