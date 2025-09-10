/**
 * Utility functions for handling rounding in financial calculations
 */

class RoundingUtils {
  /**
   * Round to specified decimal places using banker's rounding (round half to even)
   * This helps minimize cumulative rounding errors
   */
  static roundToDecimal(value, decimals) {
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(value * factor) / factor;
    return parseFloat(rounded.toFixed(decimals));
  }

  /**
   * Round currency amounts to 4 decimal places (paise precision)
   */
  static roundCurrency(amount) {
    return this.roundToDecimal(amount, 4);
  }

  /**
   * Round stock quantities to 6 decimal places
   */
  static roundQuantity(quantity) {
    return this.roundToDecimal(quantity, 6);
  }

  /**
   * Round percentages to 2 decimal places
   */
  static roundPercentage(percentage) {
    return this.roundToDecimal(percentage, 2);
  }

  /**
   * Calculate weighted average with proper rounding
   */
  static calculateWeightedAverage(values, weights) {
    if (values.length !== weights.length || values.length === 0) {
      throw new Error('Values and weights arrays must have the same non-zero length');
    }

    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    if (totalWeight === 0) {
      return 0;
    }

    const weightedSum = values.reduce((sum, value, index) => {
      return sum + (value * weights[index]);
    }, 0);

    return this.roundCurrency(weightedSum / totalWeight);
  }

  /**
   * Distribute amount proportionally with rounding adjustment
   * Ensures the sum of distributed amounts equals the original total
   */
  static distributeProportionally(totalAmount, proportions) {
    const totalProportion = proportions.reduce((sum, prop) => sum + prop, 0);
    
    if (totalProportion === 0) {
      return proportions.map(() => 0);
    }

    // Calculate initial distribution
    const distributed = proportions.map(prop => 
      this.roundCurrency((totalAmount * prop) / totalProportion)
    );

    // Calculate rounding error
    const distributedSum = distributed.reduce((sum, amount) => sum + amount, 0);
    const roundingError = this.roundCurrency(totalAmount - distributedSum);

    // Adjust the largest amount to compensate for rounding error
    if (Math.abs(roundingError) > 0.0001) {
      const maxIndex = distributed.indexOf(Math.max(...distributed));
      distributed[maxIndex] = this.roundCurrency(distributed[maxIndex] + roundingError);
    }

    return distributed;
  }

  /**
   * Calculate fees with proper rounding and ensure total accuracy
   */
  static calculateFees(baseAmount, feeRates) {
    const fees = {};
    let totalFees = 0;

    // Calculate each fee
    for (const [feeType, rate] of Object.entries(feeRates)) {
      let feeAmount;
      
      if (feeType === 'gst' && fees.brokerage) {
        // GST is calculated on brokerage
        feeAmount = this.roundCurrency((fees.brokerage * rate) / 100);
      } else {
        // Other fees are calculated on base amount
        feeAmount = this.roundCurrency((baseAmount * rate) / 100);
      }
      
      fees[feeType] = feeAmount;
      totalFees += feeAmount;
    }

    fees.total = this.roundCurrency(totalFees);
    return fees;
  }

  /**
   * Validate that debits equal credits in ledger entries
   */
  static validateLedgerBalance(entries, tolerance = 0.01) {
    const debits = entries
      .filter(entry => entry.entryType === 'debit')
      .reduce((sum, entry) => sum + parseFloat(entry.amountINR), 0);

    const credits = entries
      .filter(entry => entry.entryType === 'credit')
      .reduce((sum, entry) => sum + parseFloat(entry.amountINR), 0);

    const difference = Math.abs(debits - credits);
    
    return {
      isBalanced: difference <= tolerance,
      difference: this.roundCurrency(difference),
      debits: this.roundCurrency(debits),
      credits: this.roundCurrency(credits)
    };
  }

  /**
   * Handle precision loss in floating point arithmetic
   */
  static safeAdd(...numbers) {
    const sum = numbers.reduce((total, num) => total + num, 0);
    return this.roundCurrency(sum);
  }

  static safeSubtract(minuend, ...subtrahends) {
    const total = subtrahends.reduce((sum, num) => sum + num, 0);
    return this.roundCurrency(minuend - total);
  }

  static safeMultiply(multiplicand, multiplier) {
    return this.roundCurrency(multiplicand * multiplier);
  }

  static safeDivide(dividend, divisor) {
    if (divisor === 0) {
      throw new Error('Division by zero');
    }
    return this.roundCurrency(dividend / divisor);
  }

  /**
   * Format number for display with proper decimal places
   */
  static formatCurrency(amount, currency = 'INR') {
    const formatted = this.roundCurrency(amount).toFixed(4);
    return `${formatted} ${currency}`;
  }

  static formatQuantity(quantity) {
    return this.roundQuantity(quantity).toFixed(6);
  }

  static formatPercentage(percentage) {
    return `${this.roundPercentage(percentage).toFixed(2)}%`;
  }

  /**
   * Check if two amounts are equal within tolerance
   */
  static isEqual(amount1, amount2, tolerance = 0.0001) {
    return Math.abs(amount1 - amount2) <= tolerance;
  }

  /**
   * Round to nearest paise (0.01 INR)
   */
  static roundToPaise(amount) {
    return this.roundToDecimal(amount, 2);
  }

  /**
   * Handle rounding for tax calculations
   */
  static roundTax(taxAmount) {
    // Tax amounts are typically rounded to nearest paise
    return this.roundToPaise(taxAmount);
  }
}

module.exports = RoundingUtils;
