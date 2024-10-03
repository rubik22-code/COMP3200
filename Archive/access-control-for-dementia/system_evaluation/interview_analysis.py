import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt
import numpy as np
from scipy import stats
import matplotlib.patches as mpatches

# Set publication-quality style
plt.style.use('seaborn-v0_8-whitegrid')
plt.rcParams.update({
    "font.size": 12,
    "axes.titlesize": 14,
    "axes.labelsize": 12,
    "xtick.labelsize": 10,
    "ytick.labelsize": 10,
    "legend.fontsize": 10,
    "figure.figsize": (10, 6),
    "figure.dpi": 300
})

# --- Load Data ---
df_tasks = pd.read_excel("DementiaSystemEvaluation.xlsx", sheet_name="TaskResponses")
df_overall = pd.read_excel("DementiaSystemEvaluation.xlsx", sheet_name="OverallEvaluation")

# Print column names to debug
print("Task Responses columns:", df_tasks.columns.tolist())
print("Overall Evaluation columns:", df_overall.columns.tolist())

print(f"Loaded data: {len(df_tasks)} task responses, {len(df_overall)} overall evaluations")

# Find participant identifier column
if 'Participant ID' in df_tasks.columns:
    participant_id_col = 'Participant ID'
elif 'Participant' in df_tasks.columns:
    participant_id_col = 'Participant'
else:
    print("No participant identifier column found. Using Role as identifier.")
    participant_id_col = 'Role'

print(f"Participants: {df_tasks[participant_id_col].nunique()} unique values in '{participant_id_col}' column")
print(f"Roles: {df_tasks['Role'].value_counts().to_dict()}")

# --- Descriptive Statistics ---
task_stats = df_tasks.groupby('Role')[['Ease', 'Clarity', 'Privacy']].agg(['count', 'mean', 'std', 'min', 'max', 'median'])
overall_stats = df_overall.groupby('Role')[['Usefulness', 'ComfortWithSystem', 'TechReliability', 'InfoClarity', 'RealLifeComfort']].agg(['count', 'mean', 'std', 'min', 'max', 'median'])

# --- Prepare Task Scores ---
task_avg = df_tasks.groupby(['Role', 'Task Name'])[['Ease', 'Clarity', 'Privacy']].mean().reset_index()
task_std = df_tasks.groupby(['Role', 'Task Name'])[['Ease', 'Clarity', 'Privacy']].std().reset_index()

task_avg_melted = task_avg.melt(
    id_vars=['Role', 'Task Name'],
    value_vars=['Ease', 'Clarity', 'Privacy'],
    var_name='Metric',
    value_name='Average Score'
)

# Add Task Type column
patient_tasks = df_tasks[df_tasks['Role'] == 'Patient']['Task Name'].unique()
caregiver_tasks = df_tasks[df_tasks['Role'] == 'Caregiver']['Task Name'].unique()

task_avg_melted['Task Type'] = task_avg_melted.apply(
    lambda x: 'Patient Task' if x['Task Name'] in patient_tasks else 'Caregiver Task', 
    axis=1
)

# --- FILE 1: Task Scores Grouped by Role ---
print("Creating task_scores_grouped_by_role.png...")
plt.figure(figsize=(14, 8))
ax1 = sns.barplot(
    data=task_avg_melted,
    x='Task Name',
    y='Average Score',
    hue='Role',
    palette='Set2',
    errorbar='sd'
)

plt.title("Average Task Scores by Role", fontsize=16, pad=20)
plt.xlabel("Task Name", fontsize=12, labelpad=10)
plt.ylabel("Average Score (1-5 Scale)", fontsize=12, labelpad=10)
plt.ylim(0, 5.5)

# Rotate x-axis labels and increase spacing
plt.xticks(rotation=45, ha='right')
plt.subplots_adjust(bottom=0.3)

# Add value labels with better positioning
for i, container in enumerate(ax1.containers):
    ax1.bar_label(container, fmt='%.2f', padding=3, fontsize=9)

plt.legend(title="Role", bbox_to_anchor=(1.02, 1), loc='upper left', borderaxespad=0)
plt.tight_layout()
plt.savefig("task_scores_grouped_by_role.png", dpi=300, bbox_inches='tight')
plt.close()

# --- FILES 2-4: Task Scores by Metric ---
print("Creating task_scores_ease.png, task_scores_clarity.png, task_scores_privacy.png...")
metrics = ['Ease', 'Clarity', 'Privacy']
for metric in metrics:
    metric_data = task_avg_melted[task_avg_melted['Metric'] == metric]
    
    plt.figure(figsize=(10, 6))
    ax = sns.barplot(
        data=metric_data,
        x='Task Name',
        y='Average Score',
        hue='Role',
        palette='Set2',
        errorbar='sd'
    )
    
    plt.title(f"{metric} Scores by Task and Role", fontsize=16, pad=20)
    plt.xlabel("Task Name", fontsize=12, labelpad=10)
    plt.ylabel(f"Average {metric} Score (1-5 Scale)", fontsize=12, labelpad=10)
    plt.ylim(0, 5.5)
    
    plt.xticks(rotation=45, ha='right')
    plt.subplots_adjust(bottom=0.3)
    
    for container in ax.containers:
        ax.bar_label(container, fmt='%.2f', padding=3, fontsize=9)
    
    plt.legend(title="Role", bbox_to_anchor=(1.02, 1), loc='upper left', borderaxespad=0)
    plt.tight_layout()
    plt.savefig(f"task_scores_{metric.lower()}.png", dpi=300, bbox_inches='tight')
    plt.close()

# --- FILES 5-6: Heatmaps ---
print("Creating task_heatmap_patient.png and task_heatmap_caregiver.png with fixed spacing...")
roles = df_tasks['Role'].unique()

for role in roles:
    # Filter data for this role
    role_data = task_avg[task_avg['Role'] == role]
    
    if len(role_data) == 0:
        continue
    
    # Prepare data for heatmap
    pivot_data = role_data.drop('Role', axis=1).set_index('Task Name')
    
    fig = plt.figure(figsize=(14, max(6, len(pivot_data) * 0.8)))
    
    # Create axes for heatmap and colorbar
    ax = fig.add_axes([0.1, 0.1, 0.7, 0.8])
    cax = fig.add_axes([0.85, 0.1, 0.03, 0.8])
    
    heatmap = sns.heatmap(
        pivot_data, 
        annot=True, 
        cmap="YlGnBu", 
        vmin=1, 
        vmax=5,
        linewidths=0.5,
        fmt='.2f',
        annot_kws={"size": 10},
        cbar=True,
        cbar_ax=cax,
        ax=ax
    )
    
    cax.set_ylabel('Score (1-5)', rotation=270, labelpad=20)
    
    ax.set_title(f"{role} Task Evaluation Scores", fontsize=16, pad=20)
    ax.set_ylabel("Task Name", fontsize=12, labelpad=10)
    
    plt.savefig(f"task_heatmap_{role.lower()}.png", dpi=300, bbox_inches='tight')
    plt.close()

# --- Prepare Overall Evaluation Scores ---
overall_by_role = df_overall.groupby('Role')[
    ['Usefulness', 'ComfortWithSystem', 'TechReliability', 'InfoClarity', 'RealLifeComfort']
].mean().reset_index()

overall_std = df_overall.groupby('Role')[
    ['Usefulness', 'ComfortWithSystem', 'TechReliability', 'InfoClarity', 'RealLifeComfort']
].std().reset_index()

# Create more readable metric labels for overall evaluation
metric_labels = {
    'Usefulness': 'Usefulness',
    'ComfortWithSystem': 'System Comfort',
    'TechReliability': 'Technical Reliability',
    'InfoClarity': 'Information Clarity',
    'RealLifeComfort': 'Real-life Comfort'
}

overall_melted = overall_by_role.melt(
    id_vars='Role',
    var_name='Metric',
    value_name='Average Score'
)

overall_melted['Metric Label'] = overall_melted['Metric'].map(metric_labels)

# --- FILE 7: Overall Evaluation Scores by Role ---
print("Creating overall_scores_by_role.png...")
plt.figure(figsize=(12, 7))
ax2 = sns.barplot(
    data=overall_melted,
    x='Metric Label',
    y='Average Score',
    hue='Role',
    palette='Set2',
    errorbar='sd'
)

plt.title("Overall System Evaluation by Role", fontsize=16, pad=20)
plt.xlabel("Evaluation Criteria", fontsize=12, labelpad=10)
plt.ylabel("Average Score (1-5 Scale)", fontsize=12, labelpad=10)
plt.ylim(0, 5.5)

plt.xticks(rotation=30, ha='right')
plt.subplots_adjust(bottom=0.3)

for container in ax2.containers:
    ax2.bar_label(container, fmt='%.2f', padding=3, fontsize=9)

plt.legend(title="Role", bbox_to_anchor=(1.02, 1), loc='upper left', borderaxespad=0)
plt.tight_layout()
plt.savefig("overall_scores_by_role.png", dpi=300, bbox_inches='tight')
plt.close()

# --- FILE 8: Radar Chart for Overall Scores ---
print("Creating overall_radar_chart.png...")
categories = [metric_labels[col] for col in overall_by_role.columns[1:].tolist()]
N = len(categories)

# Create angles for radar chart
angles = [n / float(N) * 2 * np.pi for n in range(N)]
angles += angles[:1]  # Close the loop

fig, ax = plt.subplots(figsize=(10, 10), subplot_kw=dict(polar=True))

# Define styles for each role
colors = {'Patient': '#1b9e77', 'Caregiver': '#d95f02'}
markers = {'Patient': 'o', 'Caregiver': 's'}
line_styles = {'Patient': '-', 'Caregiver': '--'}

# Plot each role
for role in overall_by_role['Role'].unique():
    values = overall_by_role[overall_by_role['Role'] == role].iloc[0, 1:].values.tolist()
    values += values[:1]  # Close the loop
    
    ax.plot(angles, values, line_styles[role], linewidth=2.5, label=role, 
            color=colors[role], marker=markers[role], markersize=10)
    ax.fill(angles, values, color=colors[role], alpha=0.15)

ax.set_xticks(angles[:-1])
ax.set_xticklabels(categories, size=12)
ax.set_yticks(range(1, 6))
ax.set_yticklabels([str(i) for i in range(1, 6)], fontsize=10)
ax.set_ylim(0, 5)

ax.grid(True, linestyle='--', alpha=0.7)

plt.title("Overall System Evaluation by Role", size=20, pad=30, y=1.1)
plt.legend(loc='upper right', bbox_to_anchor=(0.1, 0.1), frameon=True, fontsize=12)
plt.tight_layout()
plt.savefig("overall_radar_chart.png", dpi=300, bbox_inches='tight')
plt.close()

print("Generated files.")