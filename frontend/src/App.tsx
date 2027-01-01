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
import { vaultAbi, vaultAddress } from "./vault";

type RecentTransaction = {
  hash: `0x${string}`;
  action: "Deposit" | "Withdraw";
  amount: string;
  account: Address;
  status: "pending" | "confirmed" | "failed" | "unknown";
  createdAt: number;
};

const transactionStorageKey = "minivault:recent-transactions";

function getErrorMessage(error: Error | null | undefined): string | undefined {
  if (!error) return undefined;

  if ("shortMessage" in error && typeof error.shortMessage === "string") {
    return error.shortMessage;
  }

  return error.message || "Something went wrong. Please try again.";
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
          (transaction.action === "Deposit" || transaction.action === "Withdraw") &&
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
  const [viewAddressInput, setViewAddressInput] = useState("");
  const [depositHash, setDepositHash] = useState<`0x${string}`>();
  const [withdrawHash, setWithdrawHash] = useState<`0x${string}`>();
  const [recentTransactions, setRecentTransactions] =
    useState<RecentTransaction[]>(readStoredTransactions);

  const connection = useConnection();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const writeContract = useWriteContract();
  const withdrawContract = useWriteContract();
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

  const parsedDepositAmount = parsePositiveEth(depositAmount);
  const parsedWithdrawAmount = parsePositiveEth(withdrawAmount);
  const depositError = getErrorMessage(writeContract.error ?? depositReceipt.error);
  const withdrawError = getErrorMessage(
    withdrawContract.error ?? withdrawReceipt.error,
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

  return (
    <main className="setup-screen">
      <p className="eyebrow">Sepolia learning project</p>
      <h1>MiniVault</h1>

      <section className="wallet-card" aria-labelledby="wallet-heading">
        <div>
          <p className="card-label">Wallet</p>
          <h2 id="wallet-heading">
            {connection.status === "connected" ? "Connected" : "Not connected"}
          </h2>
          {connectedAddress ? (
            <p className="wallet-address">
              {connectedAddress.slice(0, 6)}…{connectedAddress.slice(-4)}
              {connection.connector ? ` · ${connection.connector.name}` : ""}
            </p>
          ) : (
            <p className="wallet-address">Connect an injected browser wallet.</p>
          )}
        </div>

        {connection.status === "connected" ? (
          <button
            className="wallet-button secondary-button"
            type="button"
            disabled={disconnect.isPending}
            onClick={() => disconnect.mutate()}
          >
            {disconnect.isPending ? "Disconnecting…" : "Disconnect"}
          </button>
        ) : (
          <div className="connector-list">
            {connect.connectors.map((connector) => (
              <button
                className="wallet-button"
                key={connector.uid}
                type="button"
                disabled={connect.isPending}
                onClick={() => connect.mutate({ connector })}
              >
                {connect.isPending ? "Connecting…" : `Connect ${connector.name}`}
              </button>
            ))}
          </div>
        )}
        {connectError && <ErrorNotice message={connectError} />}
        {disconnectError && <ErrorNotice message={disconnectError} />}
      </section>

      <section className="action-card" aria-labelledby="view-address-heading">
        <div>
          <p className="card-label">Read-only lookup</p>
          <h2 id="view-address-heading">View an address</h2>
          <p className="wallet-address">
            Leave this blank to show the connected wallet. A different address can be viewed, but only its connected wallet can transact.
          </p>
        </div>
        <label className="deposit-form" htmlFor="view-address">
          Wallet address
          <input
            id="view-address"
            className="address-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={connectedAddress ?? "0x…"}
            value={viewAddressInput}
            onChange={(event) => setViewAddressInput(event.target.value)}
          />
        </label>
        {trimmedViewAddress && !viewAddressIsValid && (
          <ErrorNotice message="Enter a valid Ethereum address." />
        )}
        {selectedAddress && (
          <p className="wallet-address">
            Viewing: {selectedAddress}
            {isViewingConnectedAddress ? " (connected wallet)" : " (read-only)"}
          </p>
        )}
      </section>

      <section className="details-grid" aria-label="Network and balances">
        <article className="detail-card">
          <p className="card-label">Network</p>
          <h2>
            {connection.status === "connected"
              ? connection.chain?.name ?? "Unsupported network"
              : selectedAddress
                ? "Sepolia (read-only)"
                : "Connect a wallet or enter an address"}
          </h2>
          {connection.status === "connected" && (
            <p className="wallet-address">Chain ID: {connection.chainId}</p>
          )}
        </article>
        <article className="detail-card">
          <p className="card-label">Wallet balance</p>
          <h2>
            {selectedAddress && walletBalance.isPending
              ? "Loading…"
              : selectedAddress && walletBalance.data
                ? `${Number(formatEther(walletBalance.data.value)).toFixed(4)} ${walletBalance.data.symbol}`
                : "—"}
          </h2>
          {selectedAddress && walletBalance.error && (
            <ErrorNotice
              message={getErrorMessage(walletBalance.error) ?? "Wallet balance could not be loaded."}
            />
          )}
        </article>
        <article className="detail-card">
          <p className="card-label">Vault balance</p>
          <h2>
            {selectedAddress && vaultBalance.isPending
              ? "Loading…"
              : selectedAddress && typeof vaultBalance.data === "bigint"
                ? `${Number(formatEther(vaultBalance.data)).toFixed(4)} ETH`
                : "—"}
          </h2>
          {selectedAddress && vaultBalance.error && (
            <ErrorNotice
              message={getErrorMessage(vaultBalance.error) ?? "Vault balance could not be loaded."}
            />
          )}
        </article>
      </section>
      {connection.status === "connected" && !isSepolia && (
        <p className="network-note">Switch your wallet to Sepolia to transact.</p>
      )}
      {selectedAddress && !isViewingConnectedAddress && (
        <p className="network-note">This address is view-only. Connect the same wallet on Sepolia to transact.</p>
      )}

      <section className="action-card" aria-labelledby="deposit-heading">
        <div>
          <p className="card-label">Deposit</p>
          <h2 id="deposit-heading">Add ETH to your vault</h2>
        </div>
        <form className="deposit-form" onSubmit={handleDeposit}>
          <label htmlFor="deposit-amount">Amount in ETH</label>
          <div className="deposit-controls">
            <input
              id="deposit-amount"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0.0"
              value={depositAmount}
              onChange={(event) => setDepositAmount(event.target.value)}
            />
            <button
              className="wallet-button"
              type="submit"
              disabled={
                !parsedDepositAmount ||
                !canTransact ||
                writeContract.isPending ||
                (Boolean(depositHash) && depositReceipt.isPending)
              }
            >
              {writeContract.isPending ||
              (Boolean(depositHash) && depositReceipt.isPending)
                ? "Depositing…"
                : "Deposit ETH"}
            </button>
          </div>
          {depositAmount && !parsedDepositAmount && (
            <ErrorNotice message="Enter a positive ETH amount with at most 18 decimal places." />
          )}
        </form>
        {writeContract.isPending && (
          <p className="pending-note" role="status">Waiting for wallet approval…</p>
        )}
        {depositHash && depositReceipt.isPending && (
          <p className="pending-note" role="status">Transaction sent; waiting for Sepolia confirmation…</p>
        )}
        {depositError && <ErrorNotice message={depositError} />}
        {depositReceipt.isSuccess && (
          <p className="success-note" role="status">Deposit confirmed on Sepolia.</p>
        )}
      </section>

      <section className="action-card" aria-labelledby="withdraw-heading">
        <div>
          <p className="card-label">Withdraw</p>
          <h2 id="withdraw-heading">Take ETH out of your vault</h2>
        </div>
        <form className="deposit-form" onSubmit={handleWithdraw}>
          <label htmlFor="withdraw-amount">Amount in ETH</label>
          <div className="deposit-controls">
            <input
              id="withdraw-amount"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="0.0"
              value={withdrawAmount}
              onChange={(event) => setWithdrawAmount(event.target.value)}
            />
            <button
              className="wallet-button secondary-button max-button"
              type="button"
              disabled={typeof vaultBalance.data !== "bigint" || !canTransact}
              onClick={() => {
                if (typeof vaultBalance.data === "bigint") {
                  setWithdrawAmount(formatEther(vaultBalance.data));
                }
              }}
            >
              Max
            </button>
            <button
              className="wallet-button"
              type="submit"
              disabled={
                !parsedWithdrawAmount ||
                typeof vaultBalance.data !== "bigint" ||
                parsedWithdrawAmount > vaultBalance.data ||
                !canTransact ||
                withdrawContract.isPending ||
                (Boolean(withdrawHash) && withdrawReceipt.isPending)
              }
            >
              {withdrawContract.isPending ||
              (Boolean(withdrawHash) && withdrawReceipt.isPending)
                ? "Withdrawing…"
                : "Withdraw ETH"}
            </button>
          </div>
          {withdrawAmount && !parsedWithdrawAmount && (
            <ErrorNotice message="Enter a positive ETH amount with at most 18 decimal places." />
          )}
          {parsedWithdrawAmount &&
            typeof vaultBalance.data === "bigint" &&
            parsedWithdrawAmount > vaultBalance.data && (
              <ErrorNotice message="Withdrawal amount exceeds your vault balance." />
            )}
        </form>
        {withdrawContract.isPending && (
          <p className="pending-note" role="status">Waiting for wallet approval…</p>
        )}
        {withdrawHash && withdrawReceipt.isPending && (
          <p className="pending-note" role="status">Transaction sent; waiting for Sepolia confirmation…</p>
        )}
        {withdrawError && <ErrorNotice message={withdrawError} />}
        {withdrawReceipt.isSuccess && (
          <p className="success-note" role="status">Withdrawal confirmed on Sepolia.</p>
        )}
      </section>

      <section className="action-card" aria-labelledby="transactions-heading">
        <div>
          <p className="card-label">Activity</p>
          <h2 id="transactions-heading">Recent transactions</h2>
        </div>
        {visibleTransactions.length === 0 ? (
          <p className="wallet-address">
            Transactions sent from this app in this browser will appear here.
          </p>
        ) : (
          <ul className="transaction-list">
            {visibleTransactions.map((transaction) => (
              <li className="transaction-item" key={transaction.hash}>
                <div className="transaction-summary">
                  <strong>{transaction.action} · {transaction.amount} ETH</strong>
                  <span className={`transaction-status ${transaction.status}`}>
                    {transaction.status === "unknown" ? "status unknown after refresh" : transaction.status}
                  </span>
                </div>
                <p className="wallet-address">
                  Account: {transaction.account.slice(0, 8)}…{transaction.account.slice(-6)}
                </p>
                <p className="transaction-hash">Transaction: {transaction.hash}</p>
                <time className="wallet-address" dateTime={new Date(transaction.createdAt).toISOString()}>
                  {new Date(transaction.createdAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default App;
