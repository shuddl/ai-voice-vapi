/**
 * Business Hours Service
 * Handles business hours logic for call routing decisions
 */

const logger = require('../utils/logger');

class BusinessHoursService {
  constructor() {
    this.timezone = process.env.TIMEZONE || 'America/New_York';
    this.businessDays = this.parseBusinessDays(process.env.BUSINESS_DAYS || '1,2,3,4,5');
    this.startTime = this.parseTime(process.env.BUSINESS_HOURS_START || '09:00');
    this.endTime = this.parseTime(process.env.BUSINESS_HOURS_END || '18:00');
    this.holidays = this.parseHolidays(process.env.HOLIDAYS || '');
  }

  /**
   * Parse business days string into array of day numbers
   * @param {string} daysString - Comma-separated day numbers (0=Sunday, 6=Saturday)
   * @returns {number[]} Array of day numbers
   */
  parseBusinessDays(daysString) {
    return daysString.split(',').map(d => parseInt(d.trim(), 10)).filter(d => !isNaN(d));
  }

  /**
   * Parse time string into hours and minutes
   * @param {string} timeString - Time in HH:MM format
   * @returns {Object} Object with hours and minutes
   */
  parseTime(timeString) {
    const [hours, minutes] = timeString.split(':').map(n => parseInt(n, 10));
    return { hours, minutes };
  }

  /**
   * Parse holidays string into array of date strings
   * @param {string} holidaysString - Comma-separated dates in YYYY-MM-DD format
   * @returns {string[]} Array of date strings
   */
  parseHolidays(holidaysString) {
    if (!holidaysString) return [];
    return holidaysString.split(',').map(d => d.trim()).filter(d => d);
  }

  /**
   * Get current time in the configured timezone
   * @returns {Date} Current date/time in timezone
   */
  getCurrentTimeInTimezone() {
    const now = new Date();
    const options = {
      timeZone: this.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    };
    
    const formatter = new Intl.DateTimeFormat('en-US', options);
    const parts = formatter.formatToParts(now);
    
    const dateParts = {};
    parts.forEach(part => {
      dateParts[part.type] = part.value;
    });

    return {
      year: parseInt(dateParts.year, 10),
      month: parseInt(dateParts.month, 10),
      day: parseInt(dateParts.day, 10),
      hours: parseInt(dateParts.hour, 10),
      minutes: parseInt(dateParts.minute, 10),
      seconds: parseInt(dateParts.second, 10),
      dayOfWeek: new Date(
        parseInt(dateParts.year, 10),
        parseInt(dateParts.month, 10) - 1,
        parseInt(dateParts.day, 10)
      ).getDay()
    };
  }

  /**
   * Check if current time is within business hours
   * @returns {boolean} True if within business hours
   */
  isWithinBusinessHours() {
    const current = this.getCurrentTimeInTimezone();
    
    // Check if today is a business day
    if (!this.businessDays.includes(current.dayOfWeek)) {
      logger.debug(`Not a business day: ${current.dayOfWeek}`);
      return false;
    }

    // Check if today is a holiday
    const todayString = `${current.year}-${String(current.month).padStart(2, '0')}-${String(current.day).padStart(2, '0')}`;
    if (this.holidays.includes(todayString)) {
      logger.debug(`Holiday: ${todayString}`);
      return false;
    }

    // Convert current time to minutes since midnight
    const currentMinutes = current.hours * 60 + current.minutes;
    const startMinutes = this.startTime.hours * 60 + this.startTime.minutes;
    const endMinutes = this.endTime.hours * 60 + this.endTime.minutes;

    // Check if within time range
    const isWithin = currentMinutes >= startMinutes && currentMinutes < endMinutes;
    
    logger.debug(`Business hours check: ${current.hours}:${current.minutes} - Within: ${isWithin}`);
    
    return isWithin;
  }

  /**
   * Get the routing decision based on business hours
   * @returns {Object} Routing decision with destination and reason
   */
  getRoutingDecision() {
    const isOpen = this.isWithinBusinessHours();
    const current = this.getCurrentTimeInTimezone();

    if (isOpen) {
      return {
        destination: 'human',
        forwardTo: process.env.FORWARD_PHONE_NUMBER,
        reason: 'Within business hours',
        isBusinessHours: true,
        currentTime: `${current.hours}:${String(current.minutes).padStart(2, '0')}`,
        timezone: this.timezone
      };
    } else {
      return {
        destination: 'ai',
        reason: this.getClosedReason(current),
        isBusinessHours: false,
        currentTime: `${current.hours}:${String(current.minutes).padStart(2, '0')}`,
        timezone: this.timezone,
        nextOpen: this.getNextOpenTime(current)
      };
    }
  }

  /**
   * Get reason why business is closed
   * @param {Object} current - Current time object
   * @returns {string} Reason for being closed
   */
  getClosedReason(current) {
    const todayString = `${current.year}-${String(current.month).padStart(2, '0')}-${String(current.day).padStart(2, '0')}`;
    
    if (this.holidays.includes(todayString)) {
      return 'Holiday';
    }
    
    if (!this.businessDays.includes(current.dayOfWeek)) {
      return 'Weekend/Non-business day';
    }
    
    const currentMinutes = current.hours * 60 + current.minutes;
    const startMinutes = this.startTime.hours * 60 + this.startTime.minutes;
    
    if (currentMinutes < startMinutes) {
      return 'Before business hours';
    }
    
    return 'After business hours';
  }

  /**
   * Calculate next time business will be open
   * @param {Object} current - Current time object
   * @returns {string} Next open time description
   */
  getNextOpenTime(current) {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    
    // Check if we can open later today
    const currentMinutes = current.hours * 60 + current.minutes;
    const startMinutes = this.startTime.hours * 60 + this.startTime.minutes;
    
    if (this.businessDays.includes(current.dayOfWeek) && currentMinutes < startMinutes) {
      const todayString = `${current.year}-${String(current.month).padStart(2, '0')}-${String(current.day).padStart(2, '0')}`;
      if (!this.holidays.includes(todayString)) {
        return `Today at ${process.env.BUSINESS_HOURS_START || '09:00'}`;
      }
    }
    
    // Find next business day
    for (let i = 1; i <= 7; i++) {
      const nextDay = (current.dayOfWeek + i) % 7;
      if (this.businessDays.includes(nextDay)) {
        return `${dayNames[nextDay]} at ${process.env.BUSINESS_HOURS_START || '09:00'}`;
      }
    }
    
    return 'Next business day';
  }

  /**
   * Get business hours configuration
   * @returns {Object} Business hours configuration
   */
  getConfiguration() {
    return {
      timezone: this.timezone,
      businessDays: this.businessDays,
      startTime: `${String(this.startTime.hours).padStart(2, '0')}:${String(this.startTime.minutes).padStart(2, '0')}`,
      endTime: `${String(this.endTime.hours).padStart(2, '0')}:${String(this.endTime.minutes).padStart(2, '0')}`,
      holidays: this.holidays
    };
  }
}

module.exports = new BusinessHoursService();
