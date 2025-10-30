(function () {
  const form = document.getElementById('budget-form');
  const budgetSection = document.getElementById('budget-start-section');
  const revenueSection = document.getElementById('revenue-start-section');
  const otoFields = document.getElementById('oto-fields');
  const resultsContainer = document.getElementById('results');
  const STARTING_POINT_FIELD = 'startingPoint';
  const ASSUMED_CTR = 0.015; // 1.5%
  const RESOURCE_LABELS = {
    pixel: 'Pixel / konfiguracja analityki',
    remarketing: 'Bazy do remarketingu',
    social: 'Aktywne social media',
    mailing: 'Lista mailingowa',
    clients: 'Lista klientów',
    campaigns: 'Wcześniejsze kampanie',
    'warm-traffic': 'Ciepły ruch',
    first: 'To pierwsza kampania',
  };

  function sanitizeNumber(value) {
    if (typeof value !== 'string') {
      return NaN;
    }
    const trimmed = value.trim();
    if (!trimmed) {
      return NaN;
    }
    const normalized = trimmed.replace(/\s+/g, '').replace(/,/g, '.');
    const safe = normalized.replace(/[^0-9.-]/g, '');
    const parsed = Number.parseFloat(safe);
    return Number.isFinite(parsed) ? parsed : NaN;
  }

  function isValidNumber(value) {
    return typeof value === 'number' && !Number.isNaN(value);
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency: 'PLN',
      maximumFractionDigits: 2,
    }).format(value);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat('pl-PL', {
      maximumFractionDigits: 2,
    }).format(value);
  }

  function createResultBlock(title, lines) {
    const wrapper = document.createElement('div');
    wrapper.className = 'result-block';
    const heading = document.createElement('h3');
    heading.textContent = title;
    wrapper.appendChild(heading);

    const list = document.createElement('ul');
    lines.forEach((line) => {
      const item = document.createElement('li');
      item.textContent = line;
      list.appendChild(item);
    });
    wrapper.appendChild(list);
    return wrapper;
  }

  function toggleStartingPoint() {
    const startingPoint = form.querySelector(
      `input[name="${STARTING_POINT_FIELD}"]:checked`
    );
    const isBudget = startingPoint && startingPoint.value === 'budget';
    budgetSection.classList.toggle('hidden', !isBudget);
    revenueSection.classList.toggle('hidden', isBudget);
  }

  function toggleOtoFields() {
    const hasOto = form.elements.namedItem('hasOto');
    if (!(hasOto instanceof HTMLInputElement)) {
      return;
    }
    const show = hasOto.checked;
    otoFields.classList.toggle('hidden', !show);
    if (!show) {
      const otoPriceField = form.elements.namedItem('otoPrice');
      const otoRateField = form.elements.namedItem('otoTakeRate');
      if (otoPriceField instanceof HTMLInputElement) {
        otoPriceField.value = '';
      }
      if (otoRateField instanceof HTMLInputElement) {
        otoRateField.value = '';
      }
    }
  }

  function resetResults(message) {
    resultsContainer.replaceChildren();
    if (message) {
      resultsContainer.appendChild(
        createResultBlock('Komunikat', [message])
      );
    }
  }

  function ensureRequired(values, requirements) {
    const missing = requirements
      .filter((field) => !isValidNumber(values[field]))
      .map((field) => field);
    return missing;
  }

  function calculateRevenueScenario(values) {
    const {
      productPrice,
      conversionRate,
      effectiveLeadCost,
      revenueGoal,
      agencyFee,
      pitRate,
      vatPayer,
      otoPrice,
      otoTakeRate,
    } = values;

    const salesNeeded = Math.ceil(revenueGoal / productPrice);
    const leadsNeeded = Math.ceil(
      salesNeeded / Math.max(conversionRate / 100, 0.0001)
    );
    const adSpendRequired = leadsNeeded * effectiveLeadCost;
    const vatAmount = vatPayer ? (adSpendRequired + agencyFee) * 0.23 : 0;
    const totalCostBeforeTaxes = adSpendRequired + agencyFee;
    const pitBase = revenueGoal - totalCostBeforeTaxes;
    const pitAmount = pitBase > 0 ? pitBase * (pitRate / 100) : 0;
    const totalBudgetNeeded = totalCostBeforeTaxes + vatAmount + pitAmount;

    const otoConversion =
      isValidNumber(otoPrice) && isValidNumber(otoTakeRate)
        ? Math.max(otoTakeRate / 100, 0)
        : 0;
    const otoRevenue =
      isValidNumber(otoPrice) && otoConversion > 0
        ? salesNeeded * otoPrice * otoConversion
        : 0;
    const estimatedClicks = leadsNeeded;
    const estimatedImpressions = estimatedClicks / Math.max(ASSUMED_CTR, 0.0001);

    const resultBlocks = [];

    resultBlocks.push(
      createResultBlock('Kluczowe wskaźniki', [
        `Potrzebna liczba sprzedaży: ${formatNumber(salesNeeded)}`,
        `Potrzebna liczba leadów: ${formatNumber(leadsNeeded)}`,
        `Szacowane kliknięcia (lead = kliknięcie): ${formatNumber(
          estimatedClicks
        )}`,
        `Szacowane wyświetlenia (przy CTR 1,5%): ${formatNumber(
          estimatedImpressions
        )}`,
      ])
    );

    resultBlocks.push(
      createResultBlock('Budżet kampanii', [
        `Wydatki na reklamy: ${formatCurrency(adSpendRequired)}`,
        `Fee agencji / freelancera: ${formatCurrency(agencyFee)}`,
        `VAT 23%: ${formatCurrency(vatAmount)}`,
        `Podatek PIT (szacowany): ${formatCurrency(pitAmount)}`,
        `Łączny budżet do zabezpieczenia: ${formatCurrency(
          totalBudgetNeeded
        )}`,
      ])
    );

    const revenueLines = [
      `Docelowy przychód (główny produkt): ${formatCurrency(revenueGoal)}`,
    ];
    if (otoRevenue > 0) {
      revenueLines.push(
        `Dodatkowy przychód z OTO: ${formatCurrency(otoRevenue)}`
      );
      revenueLines.push(
        `Łączny przychód (główny produkt + OTO): ${formatCurrency(
          revenueGoal + otoRevenue
        )}`
      );
    }
    revenueLines.push(
      `Zysk przed podatkami (przychód - reklamy i fee): ${formatCurrency(
        pitBase
      )}`
    );
    revenueLines.push(
      `Zysk po PIT: ${formatCurrency(pitBase - pitAmount + otoRevenue)}`
    );

    resultBlocks.push(createResultBlock('Szacowany wynik', revenueLines));

    return resultBlocks;
  }

  function calculateBudgetScenario(values) {
    const {
      totalBudget,
      campaignDays,
      agencyFee,
      vatPayer,
      pitRate,
      productPrice,
      conversionRate,
      effectiveLeadCost,
      otoPrice,
      otoTakeRate,
    } = values;

    const budgetAfterFee = totalBudget - agencyFee;
    const adBudgetNet = vatPayer ? budgetAfterFee / 1.23 : budgetAfterFee;
    const vatAmount = vatPayer ? budgetAfterFee - adBudgetNet : 0;
    const leadsPossible = adBudgetNet > 0 ? adBudgetNet / effectiveLeadCost : 0;
    const salesPossible = leadsPossible * (conversionRate / 100);
    const revenueMain = salesPossible * productPrice;
    const otoConversion =
      isValidNumber(otoPrice) && isValidNumber(otoTakeRate)
        ? Math.max(otoTakeRate / 100, 0)
        : 0;
    const otoRevenue =
      isValidNumber(otoPrice) && otoConversion > 0
        ? salesPossible * otoPrice * otoConversion
        : 0;
    const totalRevenue = revenueMain + otoRevenue;
    const estimatedProfitBeforeTax = totalRevenue - (adBudgetNet + agencyFee);
    const pitAmount = estimatedProfitBeforeTax > 0
      ? estimatedProfitBeforeTax * (pitRate / 100)
      : 0;
    const profitAfterPit = estimatedProfitBeforeTax - pitAmount;
    const dailyBudget = campaignDays > 0 ? adBudgetNet / campaignDays : 0;
    const estimatedClicks = leadsPossible;
    const estimatedImpressions = estimatedClicks / Math.max(ASSUMED_CTR, 0.0001);

    const resultBlocks = [];

    resultBlocks.push(
      createResultBlock('Podział budżetu', [
        `Budżet po odjęciu fee: ${formatCurrency(budgetAfterFee)}`,
        `Budżet reklamowy (netto): ${formatCurrency(adBudgetNet)}`,
        `VAT 23% (jeśli dotyczy): ${formatCurrency(vatAmount)}`,
        `Średni dzienny budżet (przy ${formatNumber(campaignDays)} dniach): ${formatCurrency(
          dailyBudget
        )}`,
      ])
    );

    resultBlocks.push(
      createResultBlock('Potencjał mediowy', [
        `Szacowana liczba leadów: ${formatNumber(leadsPossible)}`,
        `Szacowana liczba sprzedaży: ${formatNumber(salesPossible)}`,
        `Szacowane kliknięcia (lead = kliknięcie): ${formatNumber(
          estimatedClicks
        )}`,
        `Szacowane wyświetlenia (przy CTR 1,5%): ${formatNumber(
          estimatedImpressions
        )}`,
      ])
    );

    resultBlocks.push(
      createResultBlock('Szacowany wynik finansowy', [
        `Przychód z głównego produktu: ${formatCurrency(revenueMain)}`,
        `Dodatkowy przychód z OTO: ${formatCurrency(otoRevenue)}`,
        `Łączny przychód: ${formatCurrency(totalRevenue)}`,
        `Szacowany zysk przed PIT: ${formatCurrency(estimatedProfitBeforeTax)}`,
        `Podatek PIT: ${formatCurrency(pitAmount)}`,
        `Szacowany zysk po PIT: ${formatCurrency(profitAfterPit)}`,
      ])
    );

    return resultBlocks;
  }

  function summarizeResources(formData) {
    const selected = formData.getAll('resources');
    const notes = formData.get('notes');
    const lines = [];
    if (selected.length > 0) {
      const readable = selected
        .map((id) => RESOURCE_LABELS[id] || id)
        .join(', ');
      lines.push(`Zaznaczone zasoby: ${readable}`);
    } else {
      lines.push('Nie zaznaczono dodatkowych zasobów.');
    }
    if (notes && typeof notes === 'string' && notes.trim().length > 0) {
      lines.push(`Notatki: ${notes.trim().slice(0, 500)}`);
    }
    return createResultBlock('Zasoby i notatki', lines);
  }

  function gatherValues(formData) {
    const productPrice = sanitizeNumber(formData.get('productPrice'));
    const conversionRate = sanitizeNumber(formData.get('conversionRate'));
    const leadCost = sanitizeNumber(formData.get('leadCost'));
    const listCost = sanitizeNumber(formData.get('listCost'));
    const effectiveLeadCost = isValidNumber(listCost) ? listCost : leadCost;
    const agencyFee = sanitizeNumber(formData.get('agencyFee'));
    const pitRate = sanitizeNumber(formData.get('pitRate'));
    const vatPayer = formData.get('vatPayer') === 'on';
    const hasOto = formData.get('hasOto') === 'on';
    const otoPrice = hasOto ? sanitizeNumber(formData.get('otoPrice')) : NaN;
    const otoTakeRate = hasOto
      ? sanitizeNumber(formData.get('otoTakeRate'))
      : NaN;

    const baseValues = {
      productPrice,
      conversionRate,
      leadCost,
      effectiveLeadCost,
      agencyFee,
      pitRate,
      vatPayer,
      otoPrice,
      otoTakeRate,
    };

    return baseValues;
  }

  function onSubmit(event) {
    event.preventDefault();
    const formData = new FormData(form);
    const startingPoint = formData.get(STARTING_POINT_FIELD) || 'budget';
    const values = gatherValues(formData);

    const requiredCommon = [
      'productPrice',
      'conversionRate',
      'leadCost',
      'agencyFee',
      'pitRate',
    ];

    let additionalRequired = [];
    if (startingPoint === 'budget') {
      values.totalBudget = sanitizeNumber(formData.get('totalBudget'));
      values.campaignDays = sanitizeNumber(formData.get('campaignDays'));
      additionalRequired = ['totalBudget', 'campaignDays'];
    } else {
      values.revenueGoal = sanitizeNumber(formData.get('revenueGoal'));
      additionalRequired = ['revenueGoal'];
    }

    const missing = ensureRequired(values, requiredCommon.concat(additionalRequired));
    if (missing.length > 0) {
      resetResults(
        'Uzupełnij proszę wszystkie wymagane pola liczbowe (wartości dodatnie).' 
      );
      return;
    }

    if (values.productPrice <= 0) {
      resetResults('Cena produktu musi być większa od zera.');
      return;
    }

    if (values.conversionRate <= 0) {
      resetResults('Współczynnik konwersji musi być większy od zera.');
      return;
    }

    if (values.effectiveLeadCost <= 0) {
      resetResults('Koszt zapisu musi być większy od zera.');
      return;
    }

    if (startingPoint === 'budget') {
      if (values.totalBudget < values.agencyFee) {
        resetResults('Budżet całkowity musi być większy niż fee agencji.');
        return;
      }
      if (values.campaignDays <= 0) {
        resetResults('Liczba dni kampanii musi być większa od zera.');
        return;
      }
    } else if (values.revenueGoal <= 0) {
      resetResults('Docelowy przychód musi być większy od zera.');
      return;
    }

    const blocks =
      startingPoint === 'budget'
        ? calculateBudgetScenario(values)
        : calculateRevenueScenario(values);

    resultsContainer.replaceChildren(...blocks, summarizeResources(formData));
  }

  form
    .querySelectorAll(`input[name="${STARTING_POINT_FIELD}"]`)
    .forEach((input) => input.addEventListener('change', toggleStartingPoint));

  const otoToggle = form.elements.namedItem('hasOto');
  if (otoToggle instanceof HTMLInputElement) {
    otoToggle.addEventListener('change', toggleOtoFields);
  }

  form.addEventListener('submit', onSubmit);
  toggleStartingPoint();
})();
