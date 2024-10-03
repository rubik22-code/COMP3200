import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

def convert_to_numeric(response):
    """Convert textual responses to numeric values (1-5)"""
    if not isinstance(response, str):
        return np.nan
    
    response = response.strip().lower()
    
    if 'strongly disagree' in response:
        return 1
    elif 'disagree' in response:
        return 2
    elif 'neutral' in response:
        return 3
    elif 'agree' in response and 'strongly' not in response:
        return 4
    elif 'strongly agree' in response:
        return 5
    else:
        print(f"Warning: Could not convert response: '{response}'")
        return np.nan

def calculate_sus_score(row):
    """Calculate SUS score for a single participant using the formula:
    SUS = 2.5 * (20 + ∑(SUS01, SUS03, SUS05, SUS07, SUS09) - ∑(SUS02, SUS04, SUS06, SUS08, SUS10))
    """
    # Get the responses to the 10 SUS questions
    responses = [row.iloc[i] for i in range(9, 19)]
    
    # Debug information
    print(f"Processing participant {row['Id']}:")
    for i, resp in enumerate(responses):
        print(f"  Q{i+1}: '{resp}' -> {convert_to_numeric(resp)}")
    
    # Convert text responses to numeric values
    numeric_values = [convert_to_numeric(r) for r in responses]
    
    if any(pd.isna(val) for val in numeric_values):
        print(f"Warning: Participant {row['Id']} has missing values. Cannot calculate SUS score.")
        return np.nan
    
    # Calculate odd-numbered questions (0-indexed: 0,2,4,6,8)
    odd_sum = sum(numeric_values[i] - 1 for i in [0, 2, 4, 6, 8])
    
    # Calculate even-numbered questions (0-indexed: 1,3,5,7,9)
    even_sum = sum(5 - numeric_values[i] for i in [1, 3, 5, 7, 9])
    
    # Apply the SUS formula
    sus_score = 2.5 * (odd_sum + even_sum)
    
    print(f"  SUS Score: {sus_score}")
    return sus_score

def main():
    # Read the CSV file with different encoding options
    file_path = 'system_evaluation/Collaborative Access Control for People with Mild Dementia.csv'
    
    encodings = ['utf-8', 'latin1', 'ISO-8859-1', 'cp1252']
    data = None
    
    for encoding in encodings:
        try:
            data = pd.read_csv(file_path, encoding=encoding)
            print(f"Successfully read CSV with encoding: {encoding}")
            break
        except Exception as e:
            print(f"Failed with encoding {encoding}: {e}")
    
    if data is None:
        print("Could not read the CSV file with any of the attempted encodings.")
        return
    
    # Print column names for debugging
    print("\nColumn names in the CSV file:")
    for i, col in enumerate(data.columns):
        print(f"{i}: {col}")
    
    # Print a sample row
    print("\nSample data (first row):")
    for col in data.columns[9:19]:  # SUS questions
        print(f"{col}: {data.iloc[0][col]}")
    
    # Calculate SUS score for each participant
    print("\nCalculating SUS scores...")
    data['SUS Score'] = data.apply(calculate_sus_score, axis=1)
    
    # Filter out NaN scores
    valid_scores = data.dropna(subset=['SUS Score'])
    
    # Print individual scores
    print("\nIndividual SUS Scores:")
    for i, row in valid_scores.iterrows():
        print(f"Participant {row['Id']}: {row['SUS Score']:.1f}")
    
    # Calculate the average SUS score
    average_score = valid_scores['SUS Score'].mean()
    print(f"\nAverage SUS Score: {average_score:.1f}")
    
    # Interpret the average score
    if average_score > 80:
        interpretation = "Excellent (Grade A)"
    elif average_score >= 68:
        interpretation = "Good (Grade B)"
    elif average_score == 68:
        interpretation = "Okay (Grade C)"
    elif average_score >= 51:
        interpretation = "Poor (Grade D)"
    else:
        interpretation = "Awful (Grade F)"
    
    print(f"Interpretation: {interpretation}")
    
    if len(valid_scores) == 0:
        print("No valid scores to visualize.")
        return
    
    # Visualize the results
    plt.figure(figsize=(12, 6))
    
    # Bar chart of individual scores
    plt.subplot(1, 2, 1)
    sns.barplot(x=valid_scores['Id'], y=valid_scores['SUS Score'])
    plt.axhline(y=68, color='r', linestyle='--', alpha=0.7)  # Add acceptable threshold line
    plt.xlabel('Participant ID')
    plt.ylabel('SUS Score')
    plt.title('Individual SUS Scores')
    plt.ylim(0, 100)
    
    # Horizontal bar showing average score with interpretation
    plt.subplot(1, 2, 2)
    
    # Define the grade boundaries
    thresholds = [0, 51, 68, 68, 80.3, 100]
    grades = ['F', 'D', 'C', 'B', 'A']
    descriptions = ['Awful', 'Poor', 'Okay', 'Good', 'Excellent']
    colors = ['#FF9AA2', '#FFB7B2', '#FFDAC1', '#E2F0CB', '#B5EAD7']
    
    # Create colored segments for grading scale
    for i in range(len(grades)):
        width = thresholds[i+1] - thresholds[i]
        if width > 0:
            plt.barh(0, width, left=thresholds[i], color=colors[i], alpha=0.7)
    
    # Add the average score marker
    plt.axvline(x=average_score, color='blue', linestyle='-', linewidth=2)
    plt.text(average_score + 1, 0, f'{average_score:.1f}', va='center', fontweight='bold')
    
    plt.yticks([])
    plt.xlim(0, 100)
    plt.title('Average SUS Score Interpretation')
    
    # Add threshold markers
    plt.axvline(x=51, color='black', linestyle=':', alpha=0.4)
    plt.axvline(x=68, color='black', linestyle=':', alpha=0.4)
    plt.axvline(x=80.3, color='black', linestyle=':', alpha=0.4)
    
    # Add threshold value labels
    plt.text(51, 0.2, "51", ha='center', va='bottom', fontsize=8)
    plt.text(68, 0.2, "68", ha='center', va='bottom', fontsize=8)
    plt.text(80.3, 0.2, "80.3", ha='center', va='bottom', fontsize=8)
    
    # Add grade labels
    plt.text(25.5, -0.15, "F - Awful", ha='center', va='top', fontsize=9, 
             bbox=dict(facecolor='white', alpha=0.8, edgecolor='none', pad=1))
    
    plt.text(59.5, -0.15, "D - Poor", ha='center', va='top', fontsize=9, 
             bbox=dict(facecolor='white', alpha=0.8, edgecolor='none', pad=1))
    
    plt.text(68, -0.35, "C - Okay", ha='center', va='top', fontsize=9, 
             bbox=dict(facecolor='white', alpha=0.8, edgecolor='none', pad=1))
    
    plt.text(74.15, -0.15, "B - Good", ha='center', va='top', fontsize=9, 
             bbox=dict(facecolor='white', alpha=0.8, edgecolor='none', pad=1))
    
    plt.text(90.15, -0.15, "A - Excellent", ha='center', va='top', fontsize=9, 
             bbox=dict(facecolor='white', alpha=0.8, edgecolor='none', pad=1))
    
    plt.grid(axis='x', linestyle='--', alpha=0.3)
    
    plt.tight_layout()
    plt.savefig('system_evaluation/sus_results.png')
    print("Visualization saved to 'system_evaluation/sus_results.png'")
    
    # Save the SUS scores to a CSV file
    result_df = pd.DataFrame({
        'Participant ID': valid_scores['Id'],
        'SUS Score': valid_scores['SUS Score']
    })
    result_df.loc[len(result_df)] = ['Average', round(average_score, 1)]
    result_df.to_csv('system_evaluation/sus_results.csv', index=False)
    print("Results saved to 'system_evaluation/sus_results.csv'")

if __name__ == "__main__":
    main()
