import qualtrics_util, survey_viz
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

import constants


def process_raw_data(in_path: str, out_path: str) -> pd.DataFrame:
    """
    Reads the raw data from a CSV file and processes it.
    Args:
        csv_path (str): The path to the CSV file.

    Returns:
        pd.DataFrame: The processed DataFrame.
    """
    df = qualtrics_util.process_raw_data(in_path)
    qualtrics_util.export_df(df, out_path)

    return df

def concat_loop_merge(df: pd.DataFrame, loops: dict, filed_name: str, add_id_col: bool = True):
    loop_dfs = []
    for loop_num, loop_name in loops.items():
        # create a new column with the loop name
        curr_df = df.loc[:, df.columns.str.startswith(loop_num + "_")]
        curr_df.columns = curr_df.columns.str.lstrip(loop_num + "_")
        curr_df.loc[:, [filed_name]] = loop_name
        curr_df.loc[:, ["data-type"]] = df.loc[:, ["data-type"]].replace(to_replace=constants.DATA_TYPES)
        if add_id_col:
            curr_df.loc[:, ["PID"]] = curr_df.index + 1
        loop_dfs.append(curr_df)

    loop_df = pd.concat(loop_dfs, axis=0)

    # combine branches
    loop_df = qualtrics_util.combine_branches(loop_df, "comfort-sharing", "Q4", "Q74")
    loop_df = qualtrics_util.combine_branches(loop_df, "sharing-access", "Q5", "Q101")
    loop_df = qualtrics_util.combine_branches(loop_df, "override-access", "Q6", "Q100")

    # relabel choices
    loop_df["sharing-access"] = loop_df["sharing-access"].replace(constants.DATA_ACCESS_RENAME)
    loop_df["override-access"] = loop_df["override-access"].replace(constants.OVERRIDING_ACCESS_RENAME)
    loop_df["Q1"] = loop_df["Q1"].replace(constants.CAREGIVER_TYPES)

    print(loop_df)
    
    return loop_df

def get_resp_count_by_dementia(df: pd.DataFrame, col: str, resps: list):
    """
    Parameters
    ----------
    df : pd.DataFrame
        The DataFrame containing the survey data.
    col : str
        The column name for the Likert scale question.
    likert_labels : list of str
        The labels of the Likert scale.

    Returns
    -------
    dict
        A dictionary mapping each label to its corresponding count.
    """
    results = {}
    for stage in constants.DEMENTIA_STAGES.values():
        stage_df = df.loc[df["dementia-stage"] == stage, :]
        col_counts = [stage_df[stage_df[col] == resp].shape[0] for resp in resps]
        results[stage] = col_counts
    return results


def gen_barplots(df: pd.DataFrame, q: str, choices: list, fname: str, 
                 percent: bool = False, figsize: tuple = (9.5, 3),
                 colors: list = None):
    results = get_resp_count_by_dementia(df, q, choices)

    for stage, counts in results.items():
        print(f"{stage} (N={sum(counts)}): {counts}")

    if percent:
        results = {k: [v / sum(results[k]) for v in results[k]] for k in results.keys()}

    survey_viz.plot_bars([results], choices, percent=percent, figsize=figsize, colors=colors)
    
    plt.savefig(f"figs/{fname}.pdf")
    plt.savefig(f"figs/{fname}.png", dpi=300)

def gen_barplots_by_datatype(df: pd.DataFrame, q: str, choices: list, fname: str, 
                             percent: bool = False, figsize: tuple = (9.5, 3), 
                             colors: list = None):
    results_list = []
    for datatype in constants.DATA_TYPES.values():
        results = get_resp_count_by_dementia(df.loc[df["data-type"]==datatype, :], q, choices)
        if percent:
            results_perc = {k: [v / sum(results[k]) for v in results[k]] for k in results.keys()}
            results_list.append(results_perc)
        else:
            results_list.append(results)

    print(results_list)
    survey_viz.plot_bars(results_list, choices, colors=colors, percent=percent, 
                         figsize=figsize, nrows=2, ncols=int(len(results_list)/2), 
                         col_labels=list(constants.DATA_TYPES.values()))

    plt.savefig(f"figs/{fname}-by-dt.pdf")
    plt.savefig(f"figs/{fname}-by-dt.png", dpi=300)

def gen_heatmap_for_multichoice_by_exp(df: pd.DataFrame, q: str, fname: str = None, 
                                       percent: bool = False):
    # Prepare the data for the heatmap
    challenges_exp = df.loc[df["Q55"] == "Yes", [q]]
    challenges_nonexp = df.loc[df["Q55"] == "No", [q]]
    _, choices_exp = qualtrics_util.multi_choice_to_list(challenges_exp, q, constants.CHALLENGES, sep=",")
    _, choices_nonexp = qualtrics_util.multi_choice_to_list(challenges_nonexp, q, constants.CHALLENGES, sep=",")
    # print(challenges_nonexp)
    if percent:
        challenges = pd.concat([
                choices_exp[choices_exp != "Prefer not to say"]
                    .value_counts().div(df.loc[df["Q55"] == "Yes", [q]].shape[0]) * 100, 
                choices_nonexp[choices_nonexp != "Prefer not to say"]
                    .value_counts().div(df.loc[df["Q55"] == "No", [q]].shape[0]) * 100
            ], 
            axis=1,
            keys=["Experienced (%)", "Non-experienced (%)"],
            names="Challenges",
        )
    else:
        challenges = pd.concat([
                choices_exp[choices_exp != "Prefer not to say"].value_counts(), 
                choices_nonexp[choices_nonexp != "Prefer not to say"].value_counts()
            ], 
            axis=1,
            keys=[f"Experienced\n(N={df.loc[df["Q55"] == "Yes", [q]].shape[0]})", 
                  f"Non-experienced\n(N={df.loc[df["Q55"] == "No", [q]].shape[0]})"
            ],
            names="Challenges",
        )
    print(challenges)

    # Create the heatmap
    sns.heatmap(challenges, annot=True, fmt=".1f" if percent else "d", vmin=0, vmax=100 if percent else None,cmap="crest")
    plt.ylabel("Challenges")
    plt.xlabel("Caring for Dementia")
    plt.tight_layout()
    if fname is not None:
        plt.savefig(f"figs/{fname}.pdf")
        plt.savefig(f"figs/{fname}.png", dpi=300)
    else:
        plt.show()

# df = process_raw_data("raw-data.csv", "processed-data.csv")
df = pd.read_csv("processed-data.csv")

# qualtrics_util.get_demographics(df, constants.DEMOGRAPHIC_Q, constants.DEMOGRAPHIC_Q_LABELS)

loop_df = concat_loop_merge(df, constants.DEMENTIA_STAGES, "dementia-stage")
print(loop_df)
gen_barplots(loop_df, "Q75", constants.YN_ANS, fname="caregiving-needs", percent=True, figsize=(13, 5))
gen_barplots(loop_df, "Q1", list(constants.CAREGIVER_TYPES.values()), fname="caregiver-types", 
             percent=True, figsize=(13, 5), 
             colors=plt.colormaps['GnBu_r'](np.linspace(0.1, 0.8, len(constants.CAREGIVER_TYPES.values()))))


gen_barplots_by_datatype(loop_df, "comfort-sharing", constants.COMFORT_ANS, "comfort-sharing", percent=True, figsize=(18, 7))

gen_barplots_by_datatype(loop_df, "sharing-access", constants.DATA_ACCESS_ANS, "sharing-access", 
                         percent=True, figsize=(15, 7), 
                         colors=plt.colormaps['Spectral_r'](np.linspace(0.1, 0.9, len(constants.DATA_ACCESS_ANS))))

gen_barplots_by_datatype(loop_df, "override-access", constants.OVERRIDING_ACCESS_ANS, 
                         "override-access", figsize=(15, 7), percent=True,
                         colors=plt.colormaps['Spectral_r'](np.linspace(0.1, 0.9, len(constants.OVERRIDING_ACCESS_ANS))))

gen_heatmap_for_multichoice_by_exp(df, "Q95", fname="caregiving-challenges", percent=True)