export function convertToWords(amount) {
  if (amount === null || amount === undefined || amount === "") return "";
  const num = Number(amount);
  if (isNaN(num)) return "";
  
  if (num === 0) return "Zero Rupees Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];

  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
  ];

  function convertBelowHundred(num) {
    if (num === 0) return "";
    if (num < 20) return ones[num];
    const ten = Math.floor(num / 10);
    const one = num % 10;
    return tens[ten] + (one > 0 ? " " + ones[one] : "");
  }

  function convertBelowThousand(num) {
    if (num === 0) return "";
    if (num < 100) return convertBelowHundred(num);
    const hundreds = Math.floor(num / 100);
    const remainder = num % 100;
    return ones[hundreds] + " Hundred" + (remainder > 0 ? " " + convertBelowHundred(remainder) : "");
  }

  function convertNumber(num) {
    if (num === 0) return "Zero";

    let result = "";
    const crores = Math.floor(num / 10000000);
    const croresRemainder = num % 10000000;

    if (crores > 0) {
      result += convertBelowThousand(crores) + " Crore ";
    }

    const lakhs = Math.floor(croresRemainder / 100000);
    const lakhsRemainder = croresRemainder % 100000;

    if (lakhs > 0) {
      result += convertBelowThousand(lakhs) + " Lakh ";
    }

    const thousands = Math.floor(lakhsRemainder / 1000);
    const thousandsRemainder = lakhsRemainder % 1000;

    if (thousands > 0) {
      result += convertBelowThousand(thousands) + " Thousand ";
    }

    if (thousandsRemainder > 0) {
      result += convertBelowThousand(thousandsRemainder);
    }

    return result.trim();
  }

  let result = convertNumber(Math.floor(num));

  // Handle decimals if present
  const decimalPart = Math.round((num % 1) * 100);
  if (decimalPart > 0) {
    result += " and " + convertNumber(decimalPart) + " Paise";
  }

  return result + " Rupees Only";
}
