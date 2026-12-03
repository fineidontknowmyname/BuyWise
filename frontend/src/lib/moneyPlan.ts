export type MoneyCategory = {
	categoryId: string;
	name: string;
	fixed: boolean;
	archived: boolean;
	monthlyPaise: number;
	allowancePaise: number;
	spentPaise: number;
	remainingPaise: number;
};

export type MoneyPlan = {
	savingsSource: { mode: 'reported' | 'account'; accountId: string } | null;
	totalSavingsPaise: number;
	monthlyOvercommittedPaise: number;
	debtStatus: string;
	emergencyTargetPaise: number;
	reviewRequired: boolean;
	plannedGoalsPaise: number;
	unassignedMonthlyPaise: number;
	revision: number;
	configured: boolean;
	period: string;
	currentPeriod: string;
	incomePaise: number;
	fixedPaise: number;
	flexiblePaise: number;
	monthlySavingsPaise: number;
	monthlyShortfallPaise: number;
	protectedPaise: number;
	reservedPaise: number;
	savingsNowPaise: number;
	cashShortfallPaise: number;
	balancePaise: number;
	emergencyPaise: number;
	categories: MoneyCategory[];
};
