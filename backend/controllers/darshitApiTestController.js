const { ethers } = require("ethers");
const asyncErrorHandler = require("../middlewares/helpers/asyncErrorHandler");
const stakingDashboardAbi = require("../../lib/abis/stakingDashboard.json");

const HOLESKY_CHAIN_ID = 17000;
const HOLESKY_RPC_URL =
  process.env.HOLESKY_RPC_URL ||
  process.env.NEXT_PUBLIC_HOLESKY_RPC_URL ||
  "https://holesky.drpc.org";
const STAKING_DASHBOARD_ADDRESS =
  process.env.STAKING_DASHBOARD_ADDRESS ||
  process.env.NEXT_PUBLIC_STAKING_DASHBOARD_ADDRESS ||
  "0xd33e9676463597AfFF5bB829796836631F4e2f1f";

const createProvider = (rpcUrl) => {
  if (ethers.JsonRpcProvider) {
    return new ethers.JsonRpcProvider(rpcUrl);
  }
  return new ethers.providers.JsonRpcProvider(rpcUrl);
};

const formatEther = (value) => {
  if (ethers.formatEther) {
    return ethers.formatEther(value);
  }
  return ethers.utils.formatEther(value);
};

const toOverview = (overview) => ({
  totalETHDeposited: overview.totalETHDeposited.toString(),
  totalETHDepositedFormatted: formatEther(overview.totalETHDeposited),
  totalETHStaked: overview.totalETHStaked.toString(),
  totalETHStakedFormatted: formatEther(overview.totalETHStaked),
  totalStakers: overview.totalStakers.toString(),
  averageStakeAmount: overview.averageStakeAmount.toString(),
  averageStakeAmountFormatted: formatEther(overview.averageStakeAmount),
});

const toLeaderboard = (leaderboard) => {
  const [stakerAddresses, stakedAmounts, percentageOfTotal] = leaderboard;
  return stakerAddresses.map((address, index) => ({
    address,
    stakedAmount: stakedAmounts[index].toString(),
    stakedAmountFormatted: formatEther(stakedAmounts[index]),
    percentageOfTotalBps: percentageOfTotal[index].toString(),
  }));
};

exports.darshitApiTest = asyncErrorHandler(async (req, res) => {
  const provider = createProvider(HOLESKY_RPC_URL);
  const dashboard = new ethers.Contract(
    STAKING_DASHBOARD_ADDRESS,
    stakingDashboardAbi,
    provider
  );

  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);
  const code = await provider.getCode(STAKING_DASHBOARD_ADDRESS);

  if (!code || code === "0x") {
    const empty = {
      success: false,
      api: "DarshitApitest",
      error: "No contract bytecode at StakingDashboard address on this RPC.",
      network: {
        name: network.name,
        chainId,
        expectedChainId: HOLESKY_CHAIN_ID,
        rpcUrl: HOLESKY_RPC_URL,
      },
      contract: STAKING_DASHBOARD_ADDRESS,
    };
    console.log("[DarshitApitest]", empty);
    return res.status(404).json(empty);
  }

  const count = Math.min(Math.max(parseInt(req.query.count, 10) || 5, 1), 20);
  const [overview, leaderboard, dETHToken, sETHToken] = await Promise.all([
    dashboard.getStakingOverview(),
    dashboard.getLeaderboard(count),
    dashboard.dETHToken(),
    dashboard.sETHToken(),
  ]);

  const payload = {
    success: true,
    api: "DarshitApitest",
    network: {
      name: network.name,
      chainId,
      rpcUrl: HOLESKY_RPC_URL,
    },
    contract: {
      name: "StakingDashboard",
      address: STAKING_DASHBOARD_ADDRESS,
      dETHToken,
      sETHToken,
    },
    stakingOverview: toOverview(overview),
    leaderboard: toLeaderboard(leaderboard),
  };

  console.log("[DarshitApitest] on-chain result", JSON.stringify(payload, null, 2));

  res.status(200).json(payload);
});
